const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

function jsonResponse(body: Record<string, unknown>, status: number, origin: string) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Headers": "content-type, apikey",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Vary": "Origin"
        }
    });
}

Deno.serve(async (request) => {
    const origin = request.headers.get("origin") ?? "";
    if (!origin || !allowedOrigins.includes(origin)) {
        return new Response(JSON.stringify({ error: "This site is not allowed to submit the form." }), {
            status: 403,
            headers: { "Content-Type": "application/json" }
        });
    }

    if (request.method === "OPTIONS") {
        return new Response("ok", {
            headers: {
                "Access-Control-Allow-Origin": origin,
                "Access-Control-Allow-Headers": "content-type, apikey",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Vary": "Origin"
            }
        });
    }

    if (request.method !== "POST") {
        return jsonResponse({ error: "Only POST requests are supported." }, 405, origin);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const contactEmail = Deno.env.get("CONTACT_EMAIL");
    const senderEmail = Deno.env.get("RESEND_FROM_EMAIL");

    if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !contactEmail || !senderEmail || allowedOrigins.length === 0) {
        console.error("Contact function configuration is incomplete.");
        return jsonResponse({ error: "The contact service is not configured yet." }, 503, origin);
    }

    let submitted: Record<string, unknown>;
    try {
        submitted = await request.json();
    } catch {
        return jsonResponse({ error: "Please submit a valid form." }, 400, origin);
    }

    const name = typeof submitted.name === "string" ? submitted.name.trim() : "";
    const email = typeof submitted.email === "string" ? submitted.email.trim() : "";
    const message = typeof submitted.message === "string" ? submitted.message.trim() : "";
    const company = typeof submitted.company === "string" ? submitted.company.trim() : "";

    if (company) {
        return jsonResponse({ error: "This message could not be accepted." }, 400, origin);
    }

    if (
        name.length < 1 ||
        name.length > 100 ||
        email.length < 3 ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        message.length < 1 ||
        message.length > 5000
    ) {
        return jsonResponse({ error: "Check your name, email address, and message, then try again." }, 400, origin);
    }

    const normalizedUrl = supabaseUrl.replace(/\/+$/, "");
    let insertResponse: Response;
    try {
        insertResponse = await fetch(`${normalizedUrl}/rest/v1/contact_messages`, {
            method: "POST",
            headers: {
                "apikey": serviceRoleKey,
                "Authorization": `Bearer ${serviceRoleKey}`,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ name, email, message })
        });
    } catch (error) {
        console.error("Contact message database request failed:", error);
        return jsonResponse({ error: "Your message could not be saved. Please try again later." }, 502, origin);
    }

    if (!insertResponse.ok) {
        console.error("Contact message database insert failed:", insertResponse.status);
        return jsonResponse({ error: "Your message could not be saved. Please try again later." }, 502, origin);
    }

    const safeName = name.replace(/[\r\n]+/g, " ");
    let notificationSent = false;
    try {
        const emailResponse = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${resendApiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: senderEmail,
                to: [contactEmail],
                reply_to: email,
                subject: `Portfolio contact from ${safeName}`,
                text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`
            })
        });

        notificationSent = emailResponse.ok;
        if (!notificationSent) {
            console.error("Contact email notification failed:", emailResponse.status);
        }
    } catch (error) {
        console.error("Contact email notification request failed:", error);
    }

    return jsonResponse({ saved: true, notificationSent }, 201, origin);
});
