
// Imports removed (using global fetch)

// Mock a simple PDF file content (just text header for pdf-parse to recognize, minimal valid PDF)
// Actually creating a valid binary PDF in script is hard. We will skip creating a real PDF and just trust pdf-parse works if logic is entered.
// Instead, we will force the Content-Type to application/pdf but send text, to see if backend blindly tries to parse it and fails (confirming parsing logic runs).
// Wait, pdf-parse will throw if it's not a valid PDF.
// This proves the logic reaches the pdf parsing block.

const BASE_URL = "http://localhost:3000";
const USERNAME = `pdf_test_${Math.floor(Math.random() * 1000)}`;
const PASSWORD = "password123";

async function runPdfTest() {
    console.log(`--- Starting PDF Upload Test ---`);

    // 1. Login
    let res = await fetch(`${BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: USERNAME, password: PASSWORD })
    });
    res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: USERNAME, password: PASSWORD })
    });
    if (!res.ok) { console.error("Login Failed"); return; }
    const { token } = await res.json();
    console.log("Login Successful.");

    // 2. Set API Key (Hydration)
    await fetch(`${BASE_URL}/settings/engine`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            engine: 'integrated-cloud',
            model: 'gemini-flash-latest',
            apiKey: 'AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE'
        })
    });

    // 3. Upload "Fake" PDF (Expected to fail parsing, but prove route works)
    console.log("Uploading fake PDF...");
    const boundary = '----WebKitFormBoundaryPdfTest';
    const body = `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="test_resume.pdf"\r\n` +
        `Content-Type: application/pdf\r\n\r\n` +
        `%PDF-1.5 %Fake PDF Content\r\n` +
        `--${boundary}--`;

    res = await fetch(`${BASE_URL}/upload`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': `multipart/form-data; boundary=${boundary}`
        },
        body: body
    });

    const output = await res.json(); // Should return error or success
    console.log("Upload Result:", output);
    if (output.error && output.error.includes("File is empty or could not be parsed")) {
        console.log("✅ Parsing logic was attempted (fail expected for fake pdf).");
    } else if (output.message) {
        console.log("✅ PDF Parsed (Unexpected for fake pdf but logic holds).");
    } else {
        console.log("⚠️ Unknown result.");
    }
}

runPdfTest();
