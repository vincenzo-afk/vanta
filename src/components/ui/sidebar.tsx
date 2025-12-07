"use client";

import { cn } from "@/lib/utils";
import Link, { LinkProps } from "next/link";
import React, { useState, createContext, useContext, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, ChevronLeft, ChevronRight } from "lucide-react";

interface Links {
  label: string;
  href: string;
  icon: React.JSX.Element | React.ReactNode;
}

interface SidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
  isPinned: boolean;
  setIsPinned: React.Dispatch<React.SetStateAction<boolean>>;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(
  undefined
);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
};

export const SidebarProvider = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

  return (
    <SidebarContext.Provider value={{ open, setOpen, animate, isPinned, setIsPinned }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const Sidebar = ({
  children,
  open,
  setOpen,
  animate,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  return (
    <SidebarProvider open={open} setOpen={setOpen} animate={animate}>
      {children}
    </SidebarProvider>
  );
};

export const SidebarBody = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <>
      <DesktopSidebar className={className}>{children}</DesktopSidebar>
      <MobileSidebar className={className}>{children}</MobileSidebar>
    </>
  );
};

export const DesktopSidebar = ({
  className,
  children,
  ...props
}: {
  className?: string;
  children: React.ReactNode;
}) => {
  const { open, setOpen, animate, isPinned, setIsPinned } = useSidebar();

  const handleMouseEnter = useCallback(() => {
    if (!isPinned) {
      setOpen(true);
    }
  }, [isPinned, setOpen]);

  const handleMouseLeave = useCallback(() => {
    if (!isPinned) {
      setOpen(false);
    }
  }, [isPinned, setOpen]);

  const togglePin = useCallback(() => {
    setIsPinned(!isPinned);
    if (!isPinned) {
      setOpen(true);
    }
  }, [isPinned, setIsPinned, setOpen]);

  const isExpanded = open || isPinned;

  return (
    <motion.div
      className={cn(
        "h-full hidden md:flex md:flex-col bg-neutral-900/80 backdrop-blur-md border-r border-white/10 flex-shrink-0 relative z-40",
        className
      )}
      initial={false}
      animate={{
        width: animate ? (isExpanded ? 280 : 72) : 280,
      }}
      transition={{
        duration: 0.3,
        ease: [0.25, 0.1, 0.25, 1],
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...props}
    >
      {/* Pin/Unpin Button */}
      <motion.button
        onClick={togglePin}
        className={cn(
          "absolute -right-3 top-6 z-50 h-6 w-6 rounded-full",
          "bg-neutral-800 border border-white/10 shadow-lg",
          "flex items-center justify-center",
          "text-neutral-400 hover:text-white hover:bg-neutral-700",
          "transition-colors duration-200",
          "opacity-0 group-hover:opacity-100",
          isExpanded && "opacity-100"
        )}
        initial={false}
        animate={{ opacity: isExpanded ? 1 : 0 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
      >
        {isPinned ? (
          <ChevronLeft className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </motion.button>

      {/* Sidebar Content */}
      <div className="flex flex-col h-full px-3 py-4 overflow-hidden">
        {children}
      </div>
    </motion.div>
  );
};

export const MobileSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) => {
  const { open, setOpen } = useSidebar();
  return (
    <>
      {/* Mobile Header Bar */}
      <div
        className={cn(
          "h-14 px-4 flex flex-row md:hidden items-center justify-between",
          "bg-neutral-900 border-b border-white/10 w-full z-50"
        )}
        {...props}
      >
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <span className="text-white text-sm font-bold">V</span>
          </div>
          <span className="text-white font-semibold">Vanta</span>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="p-2 rounded-lg hover:bg-white/5 transition-colors"
        >
          <Menu className="h-5 w-5 text-neutral-200" />
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99] md:hidden"
              onClick={() => setOpen(false)}
            />

            {/* Sidebar Panel */}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                duration: 0.3,
                ease: [0.25, 0.1, 0.25, 1],
              }}
              className={cn(
                "fixed left-0 top-0 h-full w-[280px] z-[100] md:hidden",
                "bg-neutral-900/90 backdrop-blur-xl border-r border-white/10",
                "flex flex-col",
                className
              )}
              style={{
                boxShadow: '4px 0 20px rgba(0, 0, 0, 0.5)'
              }}
            >
              {/* Mobile Sidebar Header */}
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/5">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                    <span className="text-white text-sm font-bold">V</span>
                  </div>
                  <span className="text-white font-semibold">Vanta</span>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="h-5 w-5 text-neutral-200" />
                </button>
              </div>

              {/* Mobile Sidebar Content */}
              <div className="flex-1 overflow-y-auto px-3 py-4">
                {children}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export const SidebarLink = ({
  link,
  className,
  ...props
}: {
  link: Links;
  className?: string;
  props?: LinkProps;
}) => {
  const { open, animate, isPinned } = useSidebar();
  const isExpanded = open || isPinned;

  return (
    <Link
      href={link.href}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-lg",
        "text-neutral-400 hover:text-white",
        "hover:bg-white/5 active:bg-white/10",
        "transition-all duration-200 ease-out",
        "group/sidebar",
        className
      )}
      {...props}
    >
      <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
        {link.icon}
      </div>
      <AnimatePresence mode="wait">
        {(animate ? isExpanded : true) && (
          <motion.span
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={cn(
              "text-sm font-medium whitespace-nowrap overflow-hidden",
              "group-hover/sidebar:translate-x-0.5 transition-transform duration-150"
            )}
          >
            {link.label}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
};

// New component for sidebar sections
export const SidebarSection = ({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) => {
  const { open, isPinned } = useSidebar();
  const isExpanded = open || isPinned;

  return (
    <div className={cn("mb-4", className)}>
      {title && isExpanded && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="px-3 mb-2 text-xs font-semibold text-neutral-500 uppercase tracking-wider"
        >
          {title}
        </motion.p>
      )}
      <div className="space-y-1">{children}</div>
    </div>
  );
};
