globalThis.sleep = function (ms) {
    return (function* () {
        const start = Date.now()
        while (Date.now() - start < ms) yield
    })()
}

globalThis.setTimeout = function (fn, delay, ...params) {
    return TS.add((function* () {
        yield* sleep(delay)
        fn(...params)
    })())
}

globalThis.setInterval = function (fn, delay, ...params) {
    return TS.add((function* () {
        while (true) {
            yield* sleep(delay)
            fn(...params)
        }
    })())
}

globalThis.clearTimeout = function (id) { TS.del(id) }

globalThis.clearInterval = function (id) { TS.del(id) }
