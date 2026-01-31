
const fetch = global.fetch || require('node-fetch');

const BASE_URL = "http://localhost:3000";
const USERNAME = `upload_test_${Math.floor(Math.random() * 1000)}`;
const PASSWORD = "password123";

async function runUploadTest() {
    console.log(`--- Starting Upload Endpoint Test ---`);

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

    // 2. Hydrate Settings (Simulate User Saving Key)
    console.log("Setting API Key...");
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

    // 3. Upload File
    console.log("Uploading file...");
    const fileContent = "This is a test file content.";
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';

    const body = `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="test.txt"\r\n` +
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

    if (res.ok) {
        console.log("✅ Upload Success:", await res.json());
    } else {
        console.log("❌ Upload Failed:", res.status, res.statusText);
        console.log("Response:", await res.text());
    }
}

runUploadTest();
