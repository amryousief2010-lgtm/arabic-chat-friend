-- cocgo: pin search_path on the IMMUTABLE masking helper (advisor: function_search_path_mutable)
ALTER FUNCTION public.cocgo_mask_phone(text) SET search_path = public;
