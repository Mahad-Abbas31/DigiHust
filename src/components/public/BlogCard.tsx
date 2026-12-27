import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { formatImageUrl, handleImageError } from '../../lib/imageUrlHelper';

export interface BlogCardPost {
  slug: string;
  title: string;
  category: string;
  author: string;
  image: string;
}

interface BlogCardProps {
  post: BlogCardPost;
  index?: number;
}

export const BlogCard: React.FC<BlogCardProps> = ({ post, index = 0 }) => {
  const shouldReduceMotion = useReducedMotion();
  const writerName = (post.author || 'DigiHust').replace(/^by\s+/i, '');

  return (
    <motion.div
      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{
        duration: 0.45,
        ease: [0.16, 1, 0.3, 1],
        delay: shouldReduceMotion ? 0 : index * 0.07,
      }}
      className="h-full flex flex-col"
    >
      <Link
        to={`/blog/${post.slug}`}
        className="group block relative w-full aspect-[4/5] min-h-[clamp(300px,38vh,380px)] rounded-[24px] overflow-hidden shadow-[0_20px_40px_-20px_rgba(0,0,0,0.35)] dark:ring-1 dark:ring-white/[0.08] dark:shadow-[0_25px_50px_-20px_rgba(0,0,0,0.65)] hover:-translate-y-1.5 hover:shadow-[0_25px_50px_-20px_rgba(0,0,0,0.45)] dark:hover:shadow-[0_30px_60px_-20px_rgba(0,0,0,0.85)] transition-[transform,box-shadow] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)] flex flex-col justify-end"
      >
        {post.image ? (
          <img
            src={formatImageUrl(post.image, post.category)}
            alt={post.title}
            width={800}
            height={1000}
            loading={index < 3 ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={(e) => handleImageError(e, undefined, post.category)}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-600 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div className="absolute inset-0 w-full h-full bg-gradient-to-br from-[var(--bg-surface)] to-[#080e14] flex items-center justify-center">
            <span className="text-4xl font-display font-bold text-[var(--brand-teal)]/40">
              {post.category ? post.category.charAt(0).toUpperCase() : 'D'}
            </span>
          </div>
        )}

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, transparent 35%, rgba(8,14,20,0.55) 60%, rgba(8,14,20,0.92) 100%)',
          }}
        />

        <div className="relative z-10 p-4 sm:p-[1.125rem] flex flex-col gap-2.5 w-full">
          {post.category && (
            <p className="text-[11px] uppercase tracking-[0.08em] font-medium text-white/70 leading-none">
              {post.category}
            </p>
          )}

          <h3 className="text-white font-semibold text-[clamp(1rem,1.3vw,1.25rem)] leading-snug line-clamp-2 drop-shadow-sm">
            {post.title}
          </h3>

          <p className="text-[13px] text-white/75 truncate leading-none">
            By {writerName}
          </p>

          <div className="w-full h-[40px] rounded-full bg-white text-[#01161E] font-semibold text-sm flex items-center justify-center space-x-2 transition-transform duration-300 ease-out group-hover:scale-[1.02] shadow-sm select-none mt-1">
            <span>Read more</span>
            <ArrowRight className="w-4 h-4 text-[#01161E] transition-transform duration-200 ease-out group-hover:translate-x-1" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
};
