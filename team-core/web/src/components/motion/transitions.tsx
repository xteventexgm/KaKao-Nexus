'use client';

import { AnimatePresence, motion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { motionTokens } from '@/lib/motion-tokens';
import { useSafeMotion } from '@/hooks/use-safe-motion';

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const safe = useSafeMotion(motionTokens.distance.sm);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={safe.initial}
        animate={safe.animate}
        exit={safe.exit}
        transition={{
          duration: motionTokens.duration.normal,
          ease: motionTokens.easing.smooth,
        }}
        className="min-h-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function StaggerContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: motionTokens.stagger.tight,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const safe = useSafeMotion(motionTokens.distance.xs);
  return (
    <motion.div
      variants={{
        hidden: safe.initial,
        visible: safe.animate,
      }}
      transition={{
        duration: motionTokens.duration.normal,
        ease: motionTokens.easing.smooth,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
