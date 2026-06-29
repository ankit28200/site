import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { email, name, clientVolume } = body;

    if (!email || !name) {
      return new Response(JSON.stringify({ success: false, error: 'Email and agency name are required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.log('Partner application received:', { email, name, clientVolume });

    // In production, send to email or CRM. For now, log it.
    return new Response(JSON.stringify({ success: true, message: 'Application received. We will be in touch within 24 hours.' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid request.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
