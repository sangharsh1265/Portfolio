(function () {
    "use strict";

    const form = document.querySelector("#contact-form");
    const status = document.querySelector("#contact-status");
    const submitButton = form.querySelector('button[type="submit"]');

    function showStatus(message, state) {
        status.textContent = message;
        status.className = "form-status " + state;
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const config = window.PORTFOLIO_SUPABASE_CONFIG;
        if (!config || !config.url || !config.anonKey) {
            showStatus("The contact form needs to be connected to Supabase before it can send messages.", "is-error");
            return;
        }

        const formData = new FormData(form);
        const message = {
            name: formData.get("name"),
            email: formData.get("email"),
            message: formData.get("message"),
            company: formData.get("company")
        };

        submitButton.disabled = true;
        submitButton.setAttribute("aria-busy", "true");
        showStatus("Sending your message...", "");

        try {
            const response = await fetch(config.url.replace(/\/+$/, "") + "/functions/v1/contact", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "apikey": config.anonKey
                },
                body: JSON.stringify(message)
            });

            let result;
            try {
                result = await response.json();
            } catch {
                throw new Error("The server returned an unreadable response. Please try again later.");
            }

            if (!response.ok) {
                throw new Error(result.error || "Your message could not be sent. Please try again.");
            }

            form.reset();
            if (result.notificationSent) {
                showStatus("Thank you! Your message was saved and an email notification was sent.", "is-success");
            } else {
                showStatus("Your message was saved, but the email notification could not be sent.", "is-warning");
            }
        } catch (error) {
            showStatus(error.message || "Your message could not be sent. Please try again.", "is-error");
        } finally {
            submitButton.disabled = false;
            submitButton.removeAttribute("aria-busy");
        }
    });
}());
