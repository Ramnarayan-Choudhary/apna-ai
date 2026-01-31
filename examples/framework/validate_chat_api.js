
const fetch = global.fetch || require('node-fetch'); // Use native fetch or polyfill if needed (Node 18+ has native)

const BASE_URL = "http://localhost:3000";
const USERNAME = `testuser_${Math.floor(Math.random() * 1000)}`;
const PASSWORD = "password123";

async function runTest() {
    console.log(`--- Starting API Validation Test ---`);

    // 1. Signup/Login
    console.log(`\n1. Registering/Logging in as ${USERNAME}...`);
    let token = '';

    // Try signup
    let res = await fetch(`${BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: USERNAME, password: PASSWORD })
    });

    // Login
    res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: USERNAME, password: PASSWORD })
    });

    if (!res.ok) {
        console.error("Login Failed:", await res.text());
        return;
    }

    const loginData = await res.json();
    token = loginData.token;
    console.log("Login Successful. Token received.");

    // 2. Set Engine to Integrated Cloud
    console.log(`\n2. Setting Engine to 'integrated-cloud' with dummy API key...`);
    res = await fetch(`${BASE_URL}/settings/engine`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            engine: 'integrated-cloud',
            model: 'gemini-1.5-flash',
            apiKey: 'TEST_DUMMY_KEY_12345'
        })
    });

    if (!res.ok) {
        console.error("Settings Update Failed:", await res.text());
        return;
    }
    console.log("Settings Updated:", await res.json());

    // 3. Send Chat Request
    console.log(`\n3. Sending Chat Query: "Hello" check for response...`);
    const startTime = Date.now();

    try {
        res = await fetch(`${BASE_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                query: "Hello",
                sessionId: null
            })
        });

        const duration = Date.now() - startTime;
        console.log(`Response received in ${duration}ms`);

        if (!res.ok) {
            console.error("Chat Request Failed:", res.status, res.statusText);
            console.error("Body:", await res.text());
        } else {
            const data = await res.json();
            console.log("Chat Response Data:", JSON.stringify(data, null, 2));

            if (data.answer) {
                console.log("\nSUCCESS: Received an answer from the backend.");
            } else {
                console.log("\nFAILURE: Response structure incorrect (missing 'answer').");
            }
        }

    } catch (err) {
        console.error("Network Error during Chat Request:", err);
    }
}

runTest();
