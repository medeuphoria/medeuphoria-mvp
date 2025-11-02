import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://zatuegapwocbobntmznx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InphdHVlZ2Fwd29jYm9ibnRtem54Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkwNTQ4NzksImV4cCI6MjA3NDYzMDg3OX0.gb_JkfhT7vqwDnpST7x12y_gjkt-M7xsvNOy4CCO51A";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
