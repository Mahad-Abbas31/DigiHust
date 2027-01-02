import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { formatImageUrl, getFallbackImage } from '../../lib/imageUrlHelper';

export interface BlogCardPost {
  slug: string;
  title: string;
  excerpt?: string;
  category: string;
  readTime?: string;
  author: string;
  image: string;
  hasCoverImage?: boolean;
}

interface BlogCardProps {
  post: BlogCardPost;
  index?: number;
  variant?: 'default' | 'small';
}

export const BlogCard: React.FC<BlogCardProps> = ({
  post,
  index = 0,
  variant = 'default',
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const [fallbackUsed, setFallbackUsed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setFallbackUsed(false);
  }, [post.image]);

  const writerName = (post.author || 'DigiHust editorial').replace(/^by\s+/i, '').trim() || 'DigiHust';
  const metaText = [writerName, post.readTime].filter(Boolean).join(' · ');
  const showImage = Boolean(post.hasCoverImage !== false && post.image?.trim() && !imgFailed);

  return (
    <motion.div
      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{
        duration: 0.4,
        ease: [0.16, 1, 0.3, 1],
        delay: shouldReduceMotion ? 0 : Math.min(index, 5) * 0.06,
      }}
      className="h-full flex"
    >
      <Link to={`/blog/${post.slug}`} className="dh-blog-card dh-glass dh-glass--interactive group">
        <div className="dh-blog-card__media">
          {showImage ? (
            <img
              src={
                fallbackUsed
                  ? getFallbackImage(post.category)
                  : formatImageUrl(post.image, post.category)
              }
              alt={post.title}
              width={900}
              height={600}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => {
                if (!fallbackUsed) {
                  setFallbackUsed(true);
                } else {
                  setImgFailed(true);
                }
              }}
              className="dh-blog-card__img"
            />
          ) : (
            <div className="dh-blog-card__fallback" aria-hidden="true" />
          )}
        </div>

        <div className="dh-blog-card__body">
          <div>
            {post.category && <p className="dh-blog-card__category">{post.category}</p>}
            <h3 className="dh-blog-card__title">{post.title}</h3>
            {variant !== 'small' && post.excerpt && (
              <p className="dh-blog-card__excerpt">{post.excerpt}</p>
            )}
          </div>

          <div className="dh-blog-card__footer">
            <span className="dh-blog-card__meta">{metaText}</span>
            <span className="dh-blog-card__action" aria-hidden="true">
              <ArrowUpRight className="dh-blog-card__action-icon shrink-0" size={16} strokeWidth={2} />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};
