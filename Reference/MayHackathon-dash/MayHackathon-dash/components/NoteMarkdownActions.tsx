'use client';

import { useState } from 'react';

type Props = {
  title: string;
  markdown: string;
};

export default function NoteMarkdownActions({ title, markdown }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  const handleDownload = () => {
    const filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note'}.md`;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleObsidianOpen = () => {
    const vault = 'VoiceBridge';
    const name = encodeURIComponent(title || 'Voice Note');
    const content = encodeURIComponent(markdown);
    const uri = `obsidian://new?vault=${vault}&name=${name}&content=${content}`;
    window.open(uri, '_blank');
  };

  return (
    <div className="flex items-center gap-1.5 font-sans normal-case tracking-normal">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded bg-bg-subtle/50 px-2.5 py-1 text-xs text-text-secondary hover:bg-bg-subtle hover:text-text-primary border border-border-default/50 transition-all font-medium cursor-pointer"
        title="Copy Markdown to Clipboard"
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          {copied ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
          )}
        </svg>
        {copied ? 'Copied' : 'Copy'}
      </button>

      <button
        type="button"
        onClick={handleDownload}
        className="inline-flex items-center gap-1 rounded bg-bg-subtle/50 px-2.5 py-1 text-xs text-text-secondary hover:bg-bg-subtle hover:text-text-primary border border-border-default/50 transition-all font-medium cursor-pointer"
        title="Download Markdown (.md) File"
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Download
      </button>

      <button
        type="button"
        onClick={handleObsidianOpen}
        className="inline-flex items-center gap-1 rounded bg-bg-subtle/50 px-2.5 py-1 text-xs text-text-secondary hover:bg-bg-subtle hover:text-text-primary border border-border-default/50 transition-all font-medium cursor-pointer"
        title="Open directly in Obsidian local vault"
      >
        <svg className="h-3.5 w-3.5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
        Obsidian
      </button>
    </div>
  );
}
