"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, MotionValue } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";

type ScrollStackProjectsProps = {
  profile: PortfolioProfile;
};

function StackCard({
  project,
  index,
  total,
  scrollYProgress,
}: {
  project: PortfolioProfile["projects"][number];
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
}) {
  const start = index / total;
  const end = (index + 1) / total;

  const scale = useTransform(scrollYProgress, [start, end], [1, 0.88 - index * 0.04]);
  const y = useTransform(scrollYProgress, [start, end], [index * 14, index * 14 - 20]);
  const opacity = useTransform(
    scrollYProgress,
    [start, end],
    [1, index === total - 1 ? 1 : 0.55]
  );

  return (
    <motion.article
      style={{
        scale,
        y,
        opacity,
        zIndex: total - index,
        background: `linear-gradient(145deg, ${project.color}33, #1a1a1a)`,
      }}
      className="stack-card"
    >
      <div>
        <h3 className="text-xl font-semibold text-white mb-2">{project.title}</h3>
        <p className="text-sm text-gray-400 leading-relaxed">{project.description}</p>
      </div>
      <div className="flex items-center justify-between gap-3 mt-4">
        <div className="flex flex-wrap gap-1.5">
          {project.tags.map((t) => (
            <span
              key={t}
              className="text-[10px] text-gray-500 border border-white/10 px-2 py-0.5 rounded-full"
            >
              {t}
            </span>
          ))}
        </div>
        <div className="flex gap-3 shrink-0 text-xs">
          <a
            href={project.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline"
          >
            Live
          </a>
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 underline"
          >
            Code
          </a>
        </div>
      </div>
    </motion.article>
  );
}

export default function ScrollStackProjects({ profile }: ScrollStackProjectsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });

  return (
    <div ref={ref} className="stack-scene">
      <div className="stack-pin">
        <div className="container mx-auto px-4 w-full grid lg:grid-cols-2 gap-12 items-center">
          <FadeInSide />
          <div className="stack-cards">
            {profile.projects.map((p, i) => (
              <StackCard
                key={p.id}
                project={p}
                index={i}
                total={profile.projects.length}
                scrollYProgress={scrollYProgress}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FadeInSide() {
  return (
    <div className="hidden lg:block">
      <p className="text-sm uppercase tracking-widest text-gray-500 mb-3">Projects</p>
      <h2 className="text-3xl font-bold text-white mb-4">Selected work</h2>
      <p className="text-gray-400 text-sm leading-relaxed max-w-sm">
        Scroll to see projects stack — full-stack apps built end to end.
      </p>
    </div>
  );
}
