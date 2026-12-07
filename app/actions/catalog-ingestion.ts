"use server";

import { createServerClient } from "@/lib/supabase/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as xlsx from "xlsx";
import mammoth from "mammoth";
import { cropPageImage, extractPdfImagesByPage, isFullPageImage } from '@/lib/catalog/pdf-images';

/**
 * Universal Catalog Ingestor
 * Handles PDF (Vision) and Word/Excel (Text-Extraction)
 */
export async function processCatalogFile(storagePath: string, fileName: string, fileType: string) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.id) return { success: false, error: "Authentication missing." };
    const sellerId = user.id;

    // 1. Download File
    const { data: fileData, error: downloadError } = await supabase
      .storage
      .from("temp-catalogs")
      .download(storagePath);

    if (downloadError) throw new Error(`Download failed: ${downloadError.message}`);

    const buffer = Buffer.from(await fileData.arrayBuffer());
    
    // 2. Prepare AI Parts
    let parts: any[] = [];
    const systemPrompt = `
      You are a Apex Modular Construction Catalog Ingestor. 
      Identify all products in the following data. 
      Extract: name, description, price (Numeric), specifications (JSON), category_slug, page_number, image_description,
      image_box.
      image_box is the bounding box of THIS product's own photo on its page, as [ymin, xmin, ymax, xmax]
      integers on a 0-1000 scale relative to the full page. Use only the product's photo, never the whole page,
      neighbouring products, tables or text. Use null if the product has no photo.
      Return a JSON array of objects.
    `;
    parts.push({ text: systemPrompt });

    // 3. Conditional Extraction
    if (fileType === "application/pdf") {
      console.log("Processing PDF with Vision AI...");
      const base64File = buffer.toString('base64');
      parts.push({ inlineData: { data: base64File, mimeType: fileType } });
    } else {
      console.log("Processing Document/Spreadsheet as Text...");
      let text = "";
      if (fileType.includes("spreadsheet") || fileName.endsWith(".xlsx")) {
        const workbook = xlsx.read(buffer);
        text = xlsx.utils.sheet_to_txt(workbook.Sheets[workbook.SheetNames[0]]);
      } else if (fileType.includes("word") || fileName.endsWith(".docx")) {
        const result = await mammoth.extractRawText({ buffer });
        text = result.value;
      } else {
        text = buffer.toString('utf-8');
      }
      parts[0].text += `\n\nFILE CONTENT:\n${text.substring(0, 40000)}`;
    }

    // 4. AI INVOCATION
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });

    const result = await model.generateContent({ contents: [{ role: "user", parts }] });
    const aiResponse = result.response.text();
    const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
    const extractedProducts = JSON.parse(jsonMatch ? jsonMatch[0] : "[]");

    // EXTRACT PDF IMAGES
    const extractedImagesByKey = new Map<string, string>();
    if (fileType === "application/pdf") {
      try {
        const pdfImages = await extractPdfImagesByPage(buffer);
        const productsPerPage = new Map<number, number>();
        for (const p of extractedProducts) {
          const page = p.page_number || 1;
          productsPerPage.set(page, (productsPerPage.get(page) ?? 0) + 1);
        }

        // One photo per product when the page has enough photos, otherwise share the largest.
        const seenOnPage = new Map<number, number>();
        for (const [productIndex, p] of extractedProducts.entries()) {
          const page = p.page_number || 1;
          const images = pdfImages.get(page);
          if (!images?.length) continue;
          const index = seenOnPage.get(page) ?? 0;
          seenOnPage.set(page, index + 1);

          // Flattened catalog page: crop this product's own photo using the AI-provided box.
          const flattenedPage = images.find(isFullPageImage);
          const cropped = flattenedPage && Array.isArray(p.image_box)
            ? await cropPageImage(flattenedPage, p.image_box.map(Number))
            : null;
          if (cropped) {
            const key = `${page}:crop:${productIndex}`;
            const croppedPath = `extracted/${sellerId}/${Date.now()}_p${page}_crop${productIndex}.png`;
            const { error: cropUploadError } = await supabase.storage
              .from("product-images")
              .upload(croppedPath, cropped, { contentType: 'image/png' });
            if (!cropUploadError) {
              extractedImagesByKey.set(key, supabase.storage.from("product-images").getPublicUrl(croppedPath).data.publicUrl);
              p._image_key = key;
              continue;
            }
            console.error("PDF image upload failed:", cropUploadError.message);
          }

          const enough = !flattenedPage && images.length >= (productsPerPage.get(page) ?? 1);
          const image = enough
            ? images[index]
            : images.reduce((best, current) => current.width * current.height > best.width * best.height ? current : best);
          const key = `${page}:${enough ? index : 'shared'}`;
          if (extractedImagesByKey.has(key)) {
            p._image_key = key;
            continue;
          }
          const imagePath = `extracted/${sellerId}/${Date.now()}_p${page}_${enough ? index : 'shared'}.png`;
          const { error: uploadError } = await supabase.storage
            .from("product-images")
            .upload(imagePath, image.data, { contentType: 'image/png' });
          if (uploadError) {
            console.error("PDF image upload failed:", uploadError.message);
            continue;
          }
          extractedImagesByKey.set(key, supabase.storage.from("product-images").getPublicUrl(imagePath).data.publicUrl);
          p._image_key = key;
        }
      } catch (err) {
        console.error("Failed to extract images from PDF", err);
      }
    }

    // 5. Save Drafts
    const { data: batch } = await supabase
      .from("ingestion_batches")
      .insert({ file_name: fileName, file_type: fileType, seller_id: sellerId, status: "processing" })
      .select().single();

    const drafts = extractedProducts.map((p: any) => {
      const pNum = p.page_number || 1;
      return {
        batch_id: batch.id,
        name: p.name,
        description: p.description,
        price: p.price,
        specifications: p.specifications,
        category_slug: p.category_slug,
        page_number: pNum,
        main_image_url: (p._image_key && extractedImagesByKey.get(p._image_key)) || null,
        ai_metadata: { image_description: p.image_description },
        original_data: p
      };
    });

    const { error: insertError } = await supabase.from("product_drafts").insert(drafts);
    if (insertError) {
      console.error("Supabase Insert Error:", insertError);
      return { success: false, error: "Database insertion failed: " + insertError.message };
    }
    await supabase.storage.from("temp-catalogs").remove([storagePath]);
    await supabase.from("ingestion_batches").update({ status: "completed", total_items: drafts.length }).eq("id", batch.id);

    return { success: true, batchId: batch.id, count: drafts.length };

  } catch (err: any) {
    console.error("Ingestion Error:", err.message);
    return { success: false, error: err.message };
  }
}
