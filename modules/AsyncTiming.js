export function sleep(ms) {
    return (function* () {
        const start = Date.now()
        while (Date.now() - start < ms) yield
    })()
}

export function setTimeout(fn, delay, ...params) {
    return TS.add((function* () {
        yield* sleep(delay)
        fn(...params)
    })())
}

export function setInterval(fn, delay, ...params) {
    return TS.add((function* () {
        while (true) {
            yield* sleep(delay)
            fn(...params)
        }
    })())
}

export function clearTimeout(id)  { TS.del(id) }

export function clearInterval(id) { TS.del(id) }
