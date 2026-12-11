
const SUPABASE_URL = "https://eqwdmhtfdwdgzvtytwuk.supabase.co";
const SUPABASE_KEY = "sb_publishable_OAiv8Op7QV5GldPbvXK-yg_PoZSR_Re";

const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const loginForm = document.getElementById("loginForm");
const authMessage = document.getElementById("authMessage");
const staffPanel = document.getElementById("staffPanel");

async function loadMaterials() {
    const list = document.getElementById("materialsList");

    const { data, error } = await client
        .from("study_materials")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        list.textContent = "Could not load study materials.";
        console.error(error);
        return;
    }

    list.innerHTML = "";

    if (!data.length) {
        list.textContent = "No study materials uploaded yet.";
        return;
    }

    data.forEach(material => {
        const item = document.createElement("div");
        const link = document.createElement("a");

      link.textContent = "Download PDF";

const { data: urlData } = client.storage
    .from("study-materials")
    .getPublicUrl(material.file_path);

link.href = urlData.publicUrl;
link.setAttribute("download", material.title + ".pdf");
link.target = "_blank";
link.rel = "noopener";

        const heading = document.createElement("h3");
        heading.textContent = material.title;

        const subject = document.createElement("p");
        subject.textContent = material.subject;

        item.append(heading, subject, link);
        list.appendChild(item);
    });
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    authMessage.textContent = "Signing in...";

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    const { data, error } = await client.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        authMessage.textContent = error.message;
        return;
    }

    const { data: roleData, error: roleError } = await client
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id)
        .maybeSingle();

    if (roleError || !roleData ||
        !["admin", "teacher"].includes(roleData.role)) {
        authMessage.textContent =
            "This account is not authorized as Admin or Teacher.";
        await client.auth.signOut();
        return;
    }

    authMessage.textContent =
        "Welcome! Signed in as " + roleData.role + ".";

    staffPanel.hidden = false;
    staffPanel.innerHTML = `
    <h3>Staff Dashboard</h3>

    <h3>Upload Study Materials</h3>

    <form id="uploadForm">
        <input type="text" id="pdfTitle"
            placeholder="PDF Title" required>

        <input type="text" id="pdfSubject"
            placeholder="Subject Name" required>

        <input type="file" id="pdfFile"
            accept=".pdf,application/pdf" required>

        <button type="submit">Upload PDF</button>
    </form>

    <p id="uploadMessage"></p>
`;
 document.getElementById("uploadForm")
.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("uploadMessage");
    const title = document.getElementById("pdfTitle").value.trim();
    const subject = document.getElementById("pdfSubject").value.trim();
    const file = document.getElementById("pdfFile").files[0];

    if (!file || file.type !== "application/pdf") {
        message.textContent = "Please select a PDF file.";
        return;
    }

    message.textContent = "Uploading PDF...";

    const filePath = crypto.randomUUID() + ".pdf";

    const { error: uploadError } = await client.storage
        .from("study-materials")
        .upload(filePath, file);

    if (uploadError) {
        message.textContent = uploadError.message;
        return;
    }

    const { data: userData } = await client.auth.getUser();

    const { error: insertError } = await client
        .from("study_materials")
        .insert({
            title: title,
            department: "AIML",
            subject: subject,
            file_path: filePath,
            uploaded_by: userData.user.id
        });

    if (insertError) {
        await client.storage.from("study-materials").remove([filePath]);
        message.textContent = insertError.message;
        return;
    }

    message.textContent = "PDF uploaded successfully!";
    document.getElementById("uploadForm").reset();
    await loadMaterials();
});
 
});

document.getElementById("searchInput")
    .addEventListener("input", async (event) => {
        await loadMaterials();
        const search = event.target.value.toLowerCase();

        document.querySelectorAll(".material-card").forEach(card => {
            card.hidden = !card.textContent.toLowerCase().includes(search);
        });
    });

loadMaterials();
