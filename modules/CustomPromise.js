globalThis.queueMicrotask=(()=>{
    let tasks = []
    
    TS.add(function*(){
        while(1){
            tasks.map(e=>e())
            tasks = []
            yield
        }
    }())

    return (callback)=>tasks.push(callback)
})();

globalThis.Promise = class {
    #state = void 0
    #value = void 0
    #handlers = []
    #done = false

    constructor(callback){
        /**
         * void  = Suspended
         * true  = fufilled
         * false = rejected
         */

        let scheduled = false;

        let schedule = () => {
            if (scheduled) return;
            scheduled = true;

            TS.add(() => {
                scheduled = false;
                runHandler();
            });
        };

        let runHandler =()=> {
            let handlers = this.#handlers.splice(0);

            handlers.map(h=>{
                let onRes = typeof h.onRes === "function"
                    ? h.onRes
                    : v => v;

                let onRej = typeof h.onRej === "function"
                    ? h.onRej
                    : e => { throw e };

                try {
                    let result = this.#state
                        ? onRes(this.#value)
                        : onRej(this.#value);

                    h.res(result);
                } catch (e) {
                    h.rej(e);
                }
            })
        }

        let settle = (state, value) => {
            if (this.#state !== void 0) return;

            this.#state = state;
            this.#value = value;
            schedule();
        };

        let resolveValue = value => {
            if (value === this) {return settle(false, new TypeError("Promise cannot resolve itself"));}
            if (value instanceof Promise) {return void value.then(resolveValue, reason => settle(false, reason))}

            settle(true, value);
        };

        let resolve = value => {
            if (this.#done) return;
            this.#done = true;
            resolveValue(value);
        };

        let reject = reason => {
            if (this.#done) return;
            this.#done = true;
            settle(false, reason);
        };

        try { callback(resolve, reject) }
        catch (e) { reject(e) }

        this.then=(onRes=(v=>v), onRej=(e=>{throw e}))=>{
            return new Promise((res, rej)=>{ 
                this.#handlers.push({
                    res, rej,
                    onRes, onRej
                })
                if(this.#state !== void 0){ schedule() }
            })
        }
    }
    catch(onRej){
        return this.then(void 0, onRej)
    }
    finally(onFin) {
        return this.then(
            value => Promise.resolve(onFin?.()).then(() => value),
            reason => Promise.resolve(onFin?.()).then(() => {throw reason})
        );
    }

    static resolve(v){ return v instanceof Promise ? v : new Promise((r, _) => r(v)) }
    static reject(v) { return new Promise((_, r) => r(v)) }
    static all(promises){
        return new Promise((res, rej)=>{
            let results = []
            let pending = promises.length
            if (!pending) { return res(results) }
            promises.map((p,i)=>{
                Promise.resolve(p).then(v=>{ results[i] = v; if(--pending === 0){ res(results) } }, rej)
            })
        })
    }
    static any(promises){
        return new Promise((res, rej)=>{
            let results = []
            let pending = promises.length
            if (!pending) { return rej(new AggregateError(results)) }
            promises.map((p,i)=>{
                Promise.resolve(p).then(res, v=>{ results[i] = v; if(--pending === 0){ rej(new AggregateError(results)) } })
            })
        })
    }
    static allKeyed(obj){
        return new Promise((res, rej)=>{
            let results = {}
            let keys = Object.keys(obj)
            let pending = keys.length
            if (!pending) { return res(results) }
            keys.map((key)=>{
                Promise.resolve(obj[key]).then(v=>{ results[key] = v; if(--pending === 0){ res(results) } }, rej)
            })
        })
    }
    static race(promises){
        return new Promise((res, rej)=>{
            promises.map(p=>Promise.resolve(p).then(res, rej))
        })
    }
    static withResolvers(){
        let resolve, reject;
        const promise = new Promise((res, rej) => {
            resolve = res;
            reject = rej;
        });
        return {resolve, reject, promise}
    }

    *[Symbol.iterator]() {
        while (this.#state === void 0) yield
        if (this.#state){return this.#value}
        else{throw this.#value}
    }
}

globalThis.Async = function(genFn){
    let fn = (...args)=>new Promise((res,rej)=>{
        TS.add(function*(){
            try{
                res(yield* genFn(...args))
            }catch(e){
                rej(e)
            }
        }())
    })
    Reflect.ownKeys(genFn).map(e=>Object.defineProperty(fn,e,{
        value:genFn[e]
    }))
    fn.__proto__ = genFn.__proto__
    return fn
}
