
import dotenv from "dotenv";

dotenv.config();


const PORT = process.env.PORT || 5000;


async function startServer() {
    try {
        // Import application modules only after environment variables load.
        const [
            { default: app },
            { default: connectDB },
        ] = await Promise.all([
            import("./src/app.js"),
            import("./src/config/db.js"),
        ]);

        await connectDB();

        app.listen(PORT, () => {
            console.log(`Pramaan API listening on port ${PORT}`);
            console.log(
                `Gemini configured: ${Boolean(process.env.GEMINI_API_KEY)}`
            );
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}


startServer();
