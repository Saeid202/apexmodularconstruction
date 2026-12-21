'use client'

import { useActionState } from 'react'
import { assignProject, type AssignmentState } from './actions'

type SellerOption = { id: string; business_name: string; status: string }

const initialState: AssignmentState = { message: '', error: false }

export function ProjectAssignment({
  inquiryId,
  sellerId,
  sellers,
}: {
  inquiryId: string
  sellerId: string
  sellers: SellerOption[]
}) {
  const [state, action, pending] = useActionState(assignProject, initialState)

  return (
    <form action={action} className="mt-5 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-4">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <label className="flex min-w-56 flex-col gap-1 text-sm font-medium text-gray-700">
        Assigned seller
        <select name="sellerId" defaultValue={sellerId} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900">
          <option value="">Unassigned</option>
          {sellers.map((seller) => (
            <option key={seller.id} value={seller.id} disabled={seller.status !== 'active'}>
              {seller.business_name}{seller.status !== 'active' ? ` (${seller.status})` : ''}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-60">
        {pending ? 'Saving...' : 'Save assignment'}
      </button>
      {state.message && <p role={state.error ? 'alert' : 'status'} className={`text-sm ${state.error ? 'text-red-700' : 'text-green-700'}`}>{state.message}</p>}
    </form>
  )
}
