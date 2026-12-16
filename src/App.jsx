import { useState, useEffect, useRef } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./App.css";

const DRAW_PNG_SRC =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAUCAYAAACNiR0NAAABKklEQVR4AeyQMWuDUBSFpUMpgpCp/Q0OWXV3fhmL4NClf0LbudU/0aWDIB3zZnddM/gb2ikgSOnUc4oU4rvPJJAhQ+ReOO/ccz/kXjkn/i5A8aAruE9jU0Paa+6GyvO8zyAI3tM0fWFT0wNOocWyAZXruh9lWd42TbPI89xhU9PjDDQRKgLxF29VVd0oZe7Q44wZQI2SgCvf96+5aKRHgzNm8DRuKgGXURQtEJ6tMbOchiTgNHPUWwJu6rre7qOMmc00JwHXXdf9aK2n2f83Z8zAWKN3SgI6fd8/xnH8zcWdNB70OGMGT6NEIFJ6GIb7JEm+wjDcZlnmsKnpccYM2igbkEGNv7hr2/ahKIpnNjU9DK33mANi7694p1coNjWkvQ4B2reFyfkDfwEAAP//jphy5gAAAAZJREFUAwAIim4pJrgDkgAAAABJRU5ErkJggg==";

function App() {
  const [excalidrawAPI, setExcalidrawAPI] = useState(null);
  const [appState, setAppState] = useState({});
  const [elements, setElements] = useState([]);
  const [mounted, setMounted] = useState(false);

  const [cursorSize, setCursorSize] = useState(() => {
    const saved = localStorage.getItem("drawCursorSize");
    return saved ? Number(saved) : 14;
  });
  const [isDrawActive, setIsDrawActive] = useState(false);

  const containerRef = useRef(null);
  const cursorOverlayRef = useRef(null);
  const activeToolTypeRef = useRef(null);
  const cursorSizeRef = useRef(cursorSize);

  useEffect(() => {
    cursorSizeRef.current = cursorSize;
    localStorage.setItem("drawCursorSize", String(cursorSize));
  }, [cursorSize]);

  const checkDrawSelected = () => {
    const drawRadio = containerRef.current?.querySelector(
        'input[data-testid="toolbar-freedraw"]'
    );
    if (drawRadio) {
      return Boolean(drawRadio.checked);
    }
    return activeToolTypeRef.current === "freedraw";
  };

  const updateCanvasCursorMode = (canvas, drawSelected) => {
    if (!canvas) return;
    if (drawSelected) {
      if (canvas.style.cursor !== "none") {
        canvas.style.cursor = "none";
      }
    } else if (canvas.style.cursor === "none") {
      canvas.style.cursor = "";
    }
  };

  useEffect(() => {
    window.EXCALIDRAW_ASSET_PATH = "/";

    const handleBeforeUnload = () => {
      if (!excalidrawAPI) return;

      const currentAppState = { ...excalidrawAPI.getAppState() };
      const currentElements = excalidrawAPI.getSceneElements();

      delete currentAppState.collaborators;

      localStorage.setItem("excalidrawState", JSON.stringify(currentAppState));
      localStorage.setItem("excalidrawElements", JSON.stringify(currentElements));
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    const savedState = localStorage.getItem("excalidrawState");
    if (savedState) {
      setAppState(JSON.parse(savedState));
    }

    const savedElements = localStorage.getItem("excalidrawElements");
    if (savedElements) {
      setElements(JSON.parse(savedElements));
    }

    setMounted(true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [excalidrawAPI]);

  useEffect(() => {
    if (!mounted || !containerRef.current) return;

    let canvasObserver = null;
    let observedCanvas = null;

    const refreshToolState = () => {
      const drawSelected = checkDrawSelected();
      setIsDrawActive(drawSelected);
      const canvas = containerRef.current?.querySelector(
          "canvas.excalidraw__canvas.interactive"
      );
      updateCanvasCursorMode(canvas, drawSelected);
    };

    const attachToCanvas = () => {
      const canvas = containerRef.current?.querySelector(
          "canvas.excalidraw__canvas.interactive"
      );
      if (!canvas) return;

      updateCanvasCursorMode(canvas, checkDrawSelected());

      if (canvas === observedCanvas) return;
      observedCanvas = canvas;
      canvasObserver?.disconnect();

      canvasObserver = new MutationObserver(() => {
        updateCanvasCursorMode(canvas, checkDrawSelected());
      });

      canvasObserver.observe(canvas, {
        attributes: true,
        attributeFilter: ["style"],
      });
    };

    const domObserver = new MutationObserver(() => {
      attachToCanvas();
      refreshToolState();
    });

    domObserver.observe(containerRef.current, {
      childList: true,
      subtree: true,
    });

    const handlePointerMove = (e) => {
      const el = cursorOverlayRef.current;
      if (!el) return;
      const size = cursorSizeRef.current;
      const half = size / 2;
      el.style.transform = `translate3d(${e.clientX - half}px, ${e.clientY - half}px, 0)`;
    };

    const handleToolEvent = () => {
      requestAnimationFrame(() => {
        attachToCanvas();
        refreshToolState();
      });
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("change", handleToolEvent, true);
    document.addEventListener("click", handleToolEvent, true);
    document.addEventListener("keyup", handleToolEvent, true);

    attachToCanvas();
    refreshToolState();

    return () => {
      canvasObserver?.disconnect();
      domObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("change", handleToolEvent, true);
      document.removeEventListener("click", handleToolEvent, true);
      document.removeEventListener("keyup", handleToolEvent, true);
    };
  }, [mounted]);

  return (
      <main ref={containerRef} className="container">
        {mounted ? (
            <>
              <Excalidraw
                  excalidrawAPI={(api) => setExcalidrawAPI(api)}
                  initialData={{
                    appState: appState,
                    elements: elements,
                  }}
                  onChange={(_els, currentAppState) => {
                    activeToolTypeRef.current = currentAppState?.activeTool?.type || null;
                    const drawSelected = checkDrawSelected();
                    setIsDrawActive(drawSelected);
                    const canvas = containerRef.current?.querySelector(
                        "canvas.excalidraw__canvas.interactive"
                    );
                    updateCanvasCursorMode(canvas, drawSelected);
                  }}
              />

              <div
                  style={{
                    position: "fixed",
                    top: 12,
                    right: 12,
                    zIndex: 9999,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: "rgba(255, 255, 255, 0.92)",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                    fontSize: 12,
                    userSelect: "none",
                  }}
              >
                <span>Курсор Draw: {cursorSize}px</span>
                <input
                    type="range"
                    min={8}
                    max={32}
                    step={2}
                    value={cursorSize}
                    onChange={(e) => setCursorSize(Number(e.target.value))}
                />
              </div>

              {isDrawActive && (
                  <img
                      ref={cursorOverlayRef}
                      src={DRAW_PNG_SRC}
                      alt=""
                      aria-hidden="true"
                      style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        width: `${cursorSize}px`,
                        height: `${cursorSize}px`,
                        pointerEvents: "none",
                        zIndex: 9998,
                        willChange: "transform",
                      }}
                  />
              )}
            </>
        ) : (
            <div className="loading">
              <div className="loading-spinner"></div>
              <p>Loading...</p>
            </div>
        )}
      </main>
  );
}

export default App;