import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { cn } from "@/lib/utils";

// 터치 환경 감지 함수
function isTouchDevice() {
  return (
    typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0)
  );
}

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  );
}

const TriggerContext = React.createContext<React.RefObject<HTMLButtonElement | null> | null>(null);
const viewportInset = 20;

function TooltipRoot(props: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  const trigger = React.useRef<HTMLButtonElement>(null);
  return (
    <TriggerContext.Provider value={trigger}>
      <TooltipPrimitive.Root {...props} />
    </TriggerContext.Provider>
  );
}

function Tooltip({ children, ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  const [open, setOpen] = React.useState(false);
  const isTouch = React.useRef(false);
  React.useEffect(() => {
    isTouch.current = isTouchDevice();
  }, []);

  // 바깥 터치 시 닫기
  React.useEffect(() => {
    if (!isTouch.current || !open) return;
    const handleTouch = () => {
      setOpen(false);
    };
    document.addEventListener("touchstart", handleTouch);
    return () => document.removeEventListener("touchstart", handleTouch);
  }, [open]);

  // Trigger에 onTouchStart를 주입하기 위해 children을 순회
  const enhancedChildren = React.Children.map(children, (child) => {
    if (
      React.isValidElement<React.ComponentProps<typeof TooltipPrimitive.Trigger>>(child) &&
      child.type === TooltipTrigger
    ) {
      // 터치 환경에서만 onTouchStart 추가
      const onTouchStart: React.TouchEventHandler<HTMLButtonElement> = (e) => {
        e.stopPropagation();
        setOpen((prev) => !prev);
        child.props.onTouchStart?.(e);
      };
      return isTouch.current ? React.cloneElement(child, { onTouchStart }) : child;
    }
    return child;
  });

  return (
    <TooltipProvider>
      <TooltipRoot
        data-slot="tooltip"
        open={isTouch.current ? open : undefined}
        onOpenChange={isTouch.current ? setOpen : undefined}
        {...props}
      >
        {enhancedChildren}
      </TooltipRoot>
    </TooltipProvider>
  );
}

Tooltip.displayName = "Tooltip";

function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const trigger = React.useContext(TriggerContext);
  return <TooltipPrimitive.Trigger ref={trigger} data-slot="tooltip-trigger" {...props} />;
}
TooltipTrigger.displayName = "TooltipTrigger";

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const trigger = React.useContext(TriggerContext);
  const [content, setContent] = React.useState<HTMLDivElement | null>(null);
  const [placement, setPlacement] = React.useState<"start" | "end" | "shift">("start");

  React.useLayoutEffect(() => {
    const anchor = trigger?.current;
    if (!anchor || !content) return;
    const measure = () => {
      const { left, right } = anchor.getBoundingClientRect();
      const width = content.offsetWidth;
      if (left + width <= document.documentElement.clientWidth - viewportInset) {
        setPlacement("start");
      } else {
        setPlacement(right - width >= viewportInset ? "end" : "shift");
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    observer.observe(content);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [content, trigger]);

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        ref={setContent}
        align={placement === "start" ? "start" : "end"}
        data-tail={placement}
        sideOffset={sideOffset}
        className={cn(
          "bg-primary text-primary-foreground animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-max max-w-[min(30rem,calc(100vw_-_40px))] break-keep [overflow-wrap:anywhere] origin-(--radix-tooltip-content-transform-origin) rounded-md px-3 py-1.5 text-xs",
          className
        )}
        {...props}
      >
        {children}
        {placement === "shift" && <TooltipPrimitive.Arrow className="fill-primary" />}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

export { TooltipRoot, Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
