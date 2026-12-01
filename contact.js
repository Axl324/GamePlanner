const config = await import("./config.js").catch(() => null);
const PUBLIC_KEY = config?.EMAILJS_PUBLIC_KEY ?? "";
const SERVICE_ID = config?.EMAILJS_SERVICE_ID ?? "";
const TEAM_TEMPLATE_ID = config?.EMAILJS_TEAM_TEMPLATE_ID ?? "";
const CONFIRMATION_TEMPLATE_ID = config?.EMAILJS_CONFIRMATION_TEMPLATE_ID ?? "";

const EMAILJS_URL = "https://api.emailjs.com/api/v1.0/email/send";
// EmailJS accepts one request per second, so the two emails can't be sent at the same time.
const REQUEST_GAP = 1100;
const MIN_MESSAGE_LENGTH = 10;

const contactForm = document.querySelector("#contact-form");
const statusBox = document.querySelector("#contact-status");
const submitButton = contactForm?.querySelector("button[type='submit']");

if (!contactForm || !statusBox || !submitButton) {
    throw new Error("About page is missing a required element");
}

const configured = [PUBLIC_KEY, SERVICE_ID, TEAM_TEMPLATE_ID, CONFIRMATION_TEMPLATE_ID].every(value => value !== "");

const state = {
    params: null,
    teamSent: false,
    sending: false,
    message: null,
    canRetry: false
};

let lastRequestEnd = 0;

class EmailError extends Error {
    constructor(status, detail) {
        super("HTTP " + status);
        this.status = status;
        this.detail = detail;
    }
}

function messageFor(error) {
    if (error instanceof EmailError) {
        if (error.status === 422) {
            return "The email address was not accepted. Check it and try again.";
        }
        if (error.status === 429) {
            return "Too many messages are being sent. Wait a moment and try again.";
        }
        return "EmailJS answered: " + (error.detail || error.message) + ".";
    }
    return "EmailJS could not be reached. Check your connection and try again.";
}

function waitForTurn() {
    const delay = Math.max(0, lastRequestEnd + REQUEST_GAP - Date.now());
    return new Promise(resolve => setTimeout(resolve, delay));
}

async function sendEmail(templateId, params) {
    await waitForTurn();

    try {
        const response = await fetch(EMAILJS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                service_id: SERVICE_ID,
                template_id: templateId,
                user_id: PUBLIC_KEY,
                template_params: params
            })
        });

        // EmailJS answers with plain text ("OK" or the reason of the error), not JSON.
        const text = (await response.text().catch(() => "")).trim();
        console.log("EmailJS response (HTTP " + response.status + "): " + text);

        if (!response.ok) {
            throw new EmailError(response.status, text.replace(/\.+$/, ""));
        }
    }
    finally {
        lastRequestEnd = Date.now();
    }
}

function render() {
    submitButton.disabled = state.sending || !configured;
    submitButton.textContent = state.sending ? "Sending…" : "Send message";

    statusBox.textContent = state.message ? state.message + " " : "";

    if (state.canRetry) {
        const retry = document.createElement("button");
        retry.className = "button button-small";
        retry.type = "button";
        retry.dataset.retry = "";
        retry.textContent = "Retry";
        statusBox.append(retry);
    }
}

async function sendMessage() {
    state.sending = true;
    state.canRetry = false;
    state.message = "Sending your message…";
    render();

    try {
        // A retry after the first email worked must not send it to the team again.
        if (!state.teamSent) {
            await sendEmail(TEAM_TEMPLATE_ID, state.params);
            state.teamSent = true;
        }
        await sendEmail(CONFIRMATION_TEMPLATE_ID, state.params);

        state.message = "Thank you, " + state.params.first_name + "! Your message was sent. We also sent a confirmation to " + state.params.email + ".";
        state.params = null;
        state.teamSent = false;
        contactForm.reset();
    }
    catch (error) {
        const start = state.teamSent
            ? "We received your message, but the confirmation email could not be sent. "
            : "Your message could not be sent. ";
        state.message = start + messageFor(error);
        state.canRetry = true;
    }
    finally {
        state.sending = false;
        render();
    }
}

function readParams() {
    const data = Object.fromEntries(new FormData(contactForm));
    return {
        first_name: data["first-name"].trim(),
        last_name: data["last-name"].trim(),
        email: data.email.trim(),
        message: data.message.trim()
    };
}

contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    if (state.sending || !configured) return;

    const params = readParams();

    // "required" and "minlength" accept text made only of spaces.
    if (params.first_name === "" || params.last_name === "" || params.message.length < MIN_MESSAGE_LENGTH) {
        state.message = "Fill in your name and write at least " + MIN_MESSAGE_LENGTH + " characters in the message.";
        state.canRetry = false;
        render();
        return;
    }

    if (JSON.stringify(params) !== JSON.stringify(state.params)) {
        state.params = params;
        state.teamSent = false;
    }
    sendMessage();
});

// Retry submits the form again, so it also picks up any correction made in the fields.
statusBox.addEventListener("click", (event) => {
    const button = event.target.closest("[data-retry]");
    if (!button || !statusBox.contains(button) || state.sending) return;
    contactForm.requestSubmit();
});

if (!config) {
    state.message = "Missing config.js. Copy config.example.js to config.js and add your API keys.";
}
else if (!configured) {
    state.message = "The contact form is not set up. Add the EMAILJS_ values to config.js.";
}

render();
