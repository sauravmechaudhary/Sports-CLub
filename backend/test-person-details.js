require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY
);

async function test() {
    const email = process.env.ADMIN_TEST_EMAIL;
    const password = process.env.ADMIN_TEST_PASSWORD;

    if (!email || !password) {
        throw new Error("Temporary test credentials are missing.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) throw error;

    const token = data.session.access_token;
    const adminId = data.user.id;

    const response = await fetch(
        `http://localhost:5000/api/admin/people/${adminId}`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const result = await response.json();

    console.log("HTTP status:", response.status);
    console.log(JSON.stringify(result, null, 2));

    await supabase.auth.signOut();
}

test().catch(error => {
    console.error("Test failed:", error.message);
    process.exit(1);
});
