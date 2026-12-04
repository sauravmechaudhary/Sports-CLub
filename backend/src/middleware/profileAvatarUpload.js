const multer = require("multer");
const {
    MAX_FILE_SIZE
} = require("../utils/profileImage");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1,
        fields: 0,
        parts: 2,
        fieldNameSize: 50
    }
}).single("avatar");

function profileAvatarUpload(req, res, next) {
    res.setHeader("Cache-Control", "private, no-store");

    if (!req.is("multipart/form-data")) {
        return res.status(415).json({
            error: "invalidImage"
        });
    }

    upload(req, res, (error) => {
        if (error) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({
                    error: "imageTooLarge"
                });
            }

            return res.status(422).json({
                error: "invalidImage"
            });
        }

        if (!req.file || !req.file.buffer?.length) {
            return res.status(422).json({
                error: "invalidImage"
            });
        }

        return next();
    });
}

module.exports = profileAvatarUpload;
