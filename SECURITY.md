# Security
Server actions use verified Supabase identities and caller-scoped database access. Keep private schema functions outside exposed schemas. Support evidence uses a private bucket and 60-second signed downloads. Treat evidence as untrusted. Malware scanning and production security review remain pending.
Keep credentials outside Git. Use only a publishable key for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Rotate exposed credentials at the provider. Restrict sandbox service credentials to isolated development environments. Inspect staged content even when ignore rules apply.
