export class RouteScope {
  constructor(name = "route") {
    this.name = name;
    this.cleanups = [];
    this.destroyed = false;
  }

  add(cleanup) {
    if (typeof cleanup === "function") this.cleanups.push(cleanup);
    return cleanup;
  }

  listen(target, type, handler, options) {
    if (!target?.addEventListener) return handler;
    target.addEventListener(type, handler, options);
    this.add(() => target.removeEventListener(type, handler, options));
    return handler;
  }

  timeout(callback, delay) {
    const id = window.setTimeout(callback, delay);
    this.add(() => window.clearTimeout(id));
    return id;
  }

  frame(callback) {
    const id = window.requestAnimationFrame(callback);
    this.add(() => window.cancelAnimationFrame(id));
    return id;
  }

  observe(observer, targets) {
    const list = targets instanceof Element ? [targets] : [...(targets || [])];
    list.forEach((target) => observer.observe(target));
    this.add(() => observer.disconnect());
    return observer;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cleanups.splice(0).reverse().forEach((cleanup) => {
      try { cleanup(); } catch (error) { console.warn(`[${this.name}] cleanup failed`, error); }
    });
  }
}

export const createRouteScope = (name) => new RouteScope(name);
