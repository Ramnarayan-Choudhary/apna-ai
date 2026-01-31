
// Removed require for form-data, using manual multipart construction
// Wait, the user seems to have 'multer' processing it, so it expects multipart/form-data.
// Let's assume Node environment. We'll try to use boundary manually or just use a helper if we can. 
// Given the environment constraints, I'll write a script that uses 'fetch' with a Blob/File polyfill if needed, or simply constructs a multipart body string.

const BASE_URL = "http://localhost:3000";
const USERNAME = `rag_test_${Math.floor(Math.random() * 1000)}`;
const PASSWORD = "password123";

async function runRagTest() {
    console.log(`--- Starting Cloud RAG Test ---`);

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

    // 2. Set Engine (Ensure it's Cloud) - Reuse existing key if possible or mock
    // In the real app, the key is already in the server env or DB. 
    // We assume the server is running with the key the user set.

    // 3. Upload File
    console.log("Uploading 'secret_project.txt'...");
    const fileContent = "This is a Top Secret Project codenamed 'Project Omega'. It aims to build a dyson sphere.";
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';

    // Manual Multipart Construction because 'form-data' package might not be there
    const body = `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="secret_project.txt"\r\n` +
        `Content-Type: text/plain\r\n\r\n` +
        `${fileContent}\r\n` +
        `--${boundary}--`;

    res = await fetch(`${BASE_URL}/upload`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': `multipart/form-data; boundary=${boundary}`
        },
        body: body
    });

    if (!res.ok) {
        console.error("Upload Failed:", res.status, await res.text());
        return;
    }
    console.log("Upload Response:", await res.json());

    // 4. Query
    console.log("Querying: 'What is Project Omega?'...");
    res = await fetch(`${BASE_URL}/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ query: "What is Project Omega?" })
    });

    const data = await res.json();
    console.log("Agent Answer:", data.answer);
}

runRagTest();
