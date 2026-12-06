const modules = import.meta.glob('../content/work/*.md', { eager: true });

export const projects = Object.entries(modules)
  .map(([file, mod]) => ({
    slug: file.split('/').pop().replace(/\.md$/, ''),
    ...mod.frontmatter,
    Content: mod.Content,
  }))
  .sort((a, b) => a.order - b.order);
