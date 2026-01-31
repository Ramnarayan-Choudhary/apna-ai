/**
 * Message Types for our Agent Framework
 * 
 * Instead of just raw strings, we use objects to track WHO said WHAT.
 */

export class BaseMessage {
    constructor(content, role) {
        this.content = content;
        this.role = role;
    }

    // specific method for serialization if needed later
    toJSON() {
        return { role: this.role, content: this.content };
    }
}

export class HumanMessage extends BaseMessage {
    constructor(content) {
        super(content, "user");
    }
}

export class AIMessage extends BaseMessage {
    constructor(content) {
        super(content, "assistant");
    }
}

export class SystemMessage extends BaseMessage {
    constructor(content) {
        super(content, "system");
    }
}
