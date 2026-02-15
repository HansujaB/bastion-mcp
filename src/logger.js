function logToolCall(toolName , params){
    console.log(JSON.stringify({
        event: "TOOL_CALL",
        tool : toolName,
        params,
        timestamp: new Date().toISOString()
    }))
}

function logError(error){
    console.error(JSON.stringify({
        event: "ERROR",
        message: error.message,
        timestamp: new Date().toISOString()
    }));
}

module.exports = {logToolCall, logError};
