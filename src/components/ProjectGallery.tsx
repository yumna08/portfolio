"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";

type ProjectGalleryProps = {
  profile: PortfolioProfile;
};

export default function ProjectGallery({ profile }: ProjectGalleryProps) {
  return (
    <div className="py-20 bg-white dark:bg-neutral-900">
      <div className="container mx-auto px-4">
        <FadeInSection className="mb-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">All Projects</h2>
          <p className="text-gray-500 text-sm mt-2">Click to view live demos</p>
        </FadeInSection>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-y-12 gap-x-10">
          {profile.projects.map((project, i) => (
            <FadeInSection key={project.id} delay={i * 0.08}>
              <motion.article
                className="group relative overflow-hidden border border-gray-200/70 dark:border-gray-800 bg-black/5 dark:bg-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.12)]"
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -6 }}
              >
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden"
                >
                  <div
                    className="w-full aspect-[16/10] relative overflow-hidden bg-neutral-950"
                    style={{
                      background: `linear-gradient(135deg, ${project.color}55, #111)`,
                    }}
                  >
                    {project.imageUrl && (
                      <motion.div
                        className="absolute inset-0"
                        initial={{ scale: 1.05 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 1.2, ease: "easeOut" }}
                      >
                        <Image
                          src={project.imageUrl}
                          alt={project.title}
                          fill
                          className="object-cover opacity-85 transition-transform duration-700 group-hover:scale-110"
                          sizes="(max-width: 1024px) 100vw, 50vw"
                        />
                      </motion.div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15 transition-opacity duration-500 group-hover:from-black/80" />
                    <motion.div
                      className="absolute inset-0"
                      animate={{ backgroundPosition: ["0% 0%", "100% 100%"] }}
                      transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                      style={{
                        backgroundImage:
                          "linear-gradient(115deg, rgba(255,255,255,0.02) 0%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0.02) 100%)",
                        backgroundSize: "200% 200%",
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-6xl font-black text-white/10 mix-blend-screen">
                      {project.title.charAt(0)}
                    </span>
                  </div>
                </a>
                <div className="relative z-10 mt-4 space-y-2 px-4 pb-5">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white group-hover:line-through transition-all">
                      {project.title}
                    </h3>
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white shrink-0"
                    >
                      GitHub
                    </a>
                  </div>
                  <p className="text-sm text-gray-500 leading-relaxed">{project.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] uppercase tracking-wider text-gray-500 border border-gray-200 dark:border-gray-700 px-2 py-1"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.article>
            </FadeInSection>
          ))}
        </div>
      </div>
    </div>
  );
}
