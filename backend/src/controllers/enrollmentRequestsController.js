const supabase = require("../config/supabase");

const ERROR_STATUS = Object.freeze({
    forbidden: 403,
    groupNotFound: 404,
    requestNotFound: 404,
    groupNotAvailable: 409,
    alreadyTeachingGroup: 409,
    noAssignedInstructor: 409,
    alreadyEnrolled: 409,
    requestAlreadyPending: 409,
    requestAlreadyResolved: 409,
    applicantNotEligible: 409,
    invalidDecision: 422,
    validation: 422
});

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function sendError(res, status, error) {
    return res.status(status).json({ error });
}

async function executeMutation(
    res,
    functionName,
    parameters,
    expectedStatus,
    httpStatus = 200
) {
    try {
        const { data, error } = await supabase.rpc(
            functionName,
            parameters
        );

        if (error) throw error;

        if (
            typeof data?.error === "string" &&
            Object.hasOwn(ERROR_STATUS, data.error)
        ) {
            return sendError(
                res,
                ERROR_STATUS[data.error],
                data.error
            );
        }

        if (
            data?.success !== true ||
            !isUuid(data.requestId) ||
            data.status !== expectedStatus ||
            (
                parameters.p_request_id &&
                data.requestId.toLowerCase() !==
                    parameters.p_request_id.toLowerCase()
            )
        ) {
            throw new Error("Invalid enrollment request response");
        }

        return res.status(httpStatus).json({
            success: true,
            requestId: data.requestId,
            status: data.status
        });
    } catch (error) {
        console.error(
            "Enrollment request operation failed:",
            functionName,
            error.code || "unexpectedError"
        );

        return sendError(res, 500, "serverError");
    }
}

// Request to join a class.
async function requestEnrollment(req, res) {
    res.set("Cache-Control", "no-store");

    if (!["MEMBER", "INSTRUCTOR"].includes(req.user.role)) {
        return sendError(res, 403, "forbidden");
    }

    const { id } = req.params;

    if (!isUuid(id)) {
        return sendError(res, 404, "groupNotFound");
    }

    return executeMutation(
        res,
        "request_group_enrollment",
        {
            p_group_id: id,
            p_actor_id: req.user.id
        },
        "PENDING",
        201
    );
}

// Approve or reject a class enrollment request.
async function reviewEnrollment(req, res) {
    res.set("Cache-Control", "no-store");

    if (req.user.role !== "INSTRUCTOR") {
        return sendError(res, 403, "forbidden");
    }

    const { id } = req.params;

    if (!isUuid(id)) {
        return sendError(res, 404, "requestNotFound");
    }

    const { decision, rejectionReason } = req.body || {};

    if (!["APPROVED", "REJECTED"].includes(decision)) {
        return sendError(res, 422, "invalidDecision");
    }

    if (
        rejectionReason !== undefined &&
        rejectionReason !== null &&
        typeof rejectionReason !== "string"
    ) {
        return sendError(res, 422, "validation");
    }

    const reason =
        typeof rejectionReason === "string"
            ? rejectionReason.trim() || null
            : null;

    if (
        (reason && [...reason].length > 500) ||
        (decision === "APPROVED" && reason !== null)
    ) {
        return sendError(res, 422, "validation");
    }

    return executeMutation(
        res,
        "review_enrollment_request",
        {
            p_request_id: id,
            p_actor_id: req.user.id,
            p_decision: decision,
            p_rejection_reason: reason
        },
        decision
    );
}

// Withdraw one's own pending request.
async function withdrawEnrollment(req, res) {
    res.set("Cache-Control", "no-store");

    if (!["MEMBER", "INSTRUCTOR"].includes(req.user.role)) {
        return sendError(res, 403, "forbidden");
    }

    const { id } = req.params;

    if (!isUuid(id)) {
        return sendError(res, 404, "requestNotFound");
    }

    return executeMutation(
        res,
        "withdraw_enrollment_request",
        {
            p_request_id: id,
            p_actor_id: req.user.id
        },
        "WITHDRAWN"
    );
}

module.exports = {
    requestEnrollment,
    reviewEnrollment,
    withdrawEnrollment
};
