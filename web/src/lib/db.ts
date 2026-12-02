import type { DataClient } from './types'
import { createMockClient } from './mockClient'
import { createSupabaseClient } from './supabaseClient'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** env 两项齐全时走真实 Supabase，否则走 localStorage mock */
export const isSupabaseEnabled: boolean = Boolean(url && anonKey)

export const db: DataClient = isSupabaseEnabled
  ? createSupabaseClient(url as string, anonKey as string)
  : createMockClient()

export { createMockClient, MemoryStorage } from './mockClient'
