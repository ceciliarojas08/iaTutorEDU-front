import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import markedKatex from 'marked-katex-extension';

const marked = new Marked({ breaks: true }, markedKatex({ throwOnError: false }));

/** Markdown + fórmulas (KaTeX). El HTML se limpia con DOMPurify antes de confiar en él. */
@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(text: string): SafeHtml {
    const html = marked.parse(text, { async: false });
    return this.sanitizer.bypassSecurityTrustHtml(
      DOMPurify.sanitize(html, { FORBID_TAGS: ['img', 'form', 'input', 'button', 'style'] }),
    );
  }
}
