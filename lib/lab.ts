import { createClient } from '@supabase/supabase-js';
export const CATS = ['thumbnails', 'logotipos', 'identidade', 'banners', 'posts', 'cartazes'];
export const LEVELS = ['iniciante', 'intermediario', 'avancado'];
export const service = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
// assine apenas caminhos já liberados por RLS
export const sign = async (p?: string | null) => p ? (await service().storage.from('lab').createSignedUrl(p, 600)).data?.signedUrl : undefined;
