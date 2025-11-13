// Lecture tolérante d'un message côté succès/erreur
export function extractApiMessage(payload: any): string | null {
  if (!payload) return null;
  if (typeof payload === 'string') return payload.trim() || null;

  if (typeof payload === 'object') {
    const any = payload as any;
    if (typeof any.message === 'string' && any.message.trim()) return any.message.trim();
    if (typeof any.detail  === 'string' && any.detail.trim())  return any.detail.trim();   // ProblemDetails.detail
    if (typeof any.title   === 'string' && any.title.trim())   return any.title.trim();    // ProblemDetails.title
    if (typeof any.data    === 'string' && any.data.trim())    return any.data.trim();     // data:string

    // FluentValidation: { errors: { Field: ["msg1","msg2"] } }
    if (any.errors && typeof any.errors === 'object') {
      const firstKey = Object.keys(any.errors)[0];
      const arr = any.errors[firstKey];
      if (Array.isArray(arr) && arr.length) return arr.join('\n');
    }
  }
  return null;
}

// Pour HttpErrorResponse : gère Blob / JSON / text
export async function extractHttpErrorMessage(e: any): Promise<string> {
  try {
    const body = e?.error ?? e;

    if (body instanceof Blob) {                      // text/plain, problem+json en blob, etc.
      const text = await body.text();
      try {
        const json = JSON.parse(text);
        return extractApiMessage(json) ?? text ?? 'Unexpected error.';
      } catch {
        return text || 'Unexpected error.';
      }
    }

    return (
      extractApiMessage(body) ||
      e?.statusText ||
      e?.message ||
      'Unexpected error.'
    );
  } catch {
    return 'Unexpected error.';
  }
}
