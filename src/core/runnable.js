/**
 * Runnable - The foundation of composable AI components
 * 
 * @module core/runnable
 */

export class Runnable {
    constructor() {
        this._name = this.constructor.name;
    }

    /**
     * Execute with a single input
     */
    async invoke(input, config = {}) {
        try {
            return await this._call(input, config);
        } catch (error) {
            throw new Error(`${this._name}.invoke() failed: ${error.message}`);
        }
    }

    /**
     * Internal execution method - override this!
     */
    async _call(input, config) {
        throw new Error(`${this._name} must implement _call() method`);
    }

    /**
     * Stream output chunks
     */
    async *stream(input, config = {}) {
        yield* this._stream(input, config);
    }

    /**
     * Internal streaming method - override for custom streaming
     */
    async *_stream(input, config) {
        yield await this._call(input, config);
    }

    /**
     * Execute with multiple inputs in parallel
     */
    async batch(inputs, config = {}) {
        const batchConfig = { ...config, batch: true };
        return await Promise.all(
            inputs.map(input => this.invoke(input, batchConfig))
        );
    }

    /**
     * Compose with another Runnable
     */
    pipe(other) {
        return new RunnableSequence([this, other]);
    }

    /**
     * Helper for debugging
     */
    toString() {
        return `${this._name}()`;
    }
}

/**
 * RunnableSequence - Sequential composition of Runnables
 */
export class RunnableSequence extends Runnable {
    constructor(steps) {
        super();
        this.steps = steps;
        this._name = `RunnableSequence[${steps.length}]`;
    }

    async _call(input, config) {
        let output = input;
        for (const step of this.steps) {
            output = await step.invoke(output, config);
        }
        return output;
    }

    async *_stream(input, config) {
        let output = input;

        // Execute all but last step normally
        for (let i = 0; i < this.steps.length - 1; i++) {
            output = await this.steps[i].invoke(output, config);
        }

        // Stream the last step
        yield* this.steps[this.steps.length - 1].stream(output, config);
    }

    pipe(other) {
        return new RunnableSequence([...this.steps, other]);
    }

    toString() {
        return this.steps.map(s => s.toString()).join(' | ');
    }
}

export default Runnable;
