import fs from "fs";
import path from "path";
import multer from "multer";

const uploadDir = path.resolve("uploads");
const publicProductImageDir = path.join(uploadDir, "public", "product-images");
const privateUploadDir = path.join(uploadDir, "private");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const getAuthenticatedUserId = (req) => req.user?._id || req.user?.id || req.user?.userId || "unknown";

const getUploadDestination = (req) => {
    if (req.originalUrl.includes("/product-image")) {
        return publicProductImageDir;
    }

    const documentType = req.originalUrl.includes("/certificates")
        ? "certificate"
        : req.originalUrl.includes("/catalogs")
            ? "catalog"
            : req.originalUrl.includes("/invoices")
                ? "invoice"
                : "document";

    return path.join(privateUploadDir, String(getAuthenticatedUserId(req)), documentType);
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const destination = getUploadDestination(req);
        fs.mkdirSync(destination, { recursive: true });
        cb(null, destination);
    },
    filename: (req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
        cb(null, `${Date.now()}-${safeName}`);
    },
});

const allowedTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const allowedExtensionsByMime = {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/webp": [".webp"],
    "application/pdf": [".pdf"],
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};
const dangerousExtensions = new Set([
    ".bat",
    ".cmd",
    ".com",
    ".exe",
    ".hta",
    ".html",
    ".js",
    ".jsp",
    ".msi",
    ".php",
    ".ps1",
    ".sh",
    ".svg",
]);

const upload = multer({
    storage,
    limits: {
        fileSize: 8 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname || "").toLowerCase();

        if (dangerousExtensions.has(extension)) {
            cb(new Error("Unsupported file type"));
            return;
        }

        if (!allowedTypes.has(file.mimetype)) {
            cb(new Error("Unsupported file type"));
            return;
        }

        if (!allowedExtensionsByMime[file.mimetype]?.includes(extension)) {
            cb(new Error("File extension does not match the uploaded file type"));
            return;
        }

        cb(null, true);
    },
});

export { privateUploadDir, publicProductImageDir, upload };
