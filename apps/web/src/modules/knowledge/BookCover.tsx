import { useState } from 'react';
import { Icon } from '../../shared/components/Icon';

/**
 * Capa do livro. Decorativa (o título está sempre ao lado), por isso `alt`
 * vazio. Sem URL, ou se a imagem falhar (offline, link expirado), mostra o
 * ícone do pilar no mesmo tamanho, sem deslocar o layout.
 */
export function BookCover({
  url,
  size = 'list',
}: {
  url?: string | undefined;
  size?: 'list' | 'result' | 'shelf' | 'thumb';
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const broken = !url || failed === url;
  return (
    <span className={`book-cover book-cover--${size}`} aria-hidden="true">
      {broken ? (
        <Icon name="book" />
      ) : (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(url)}
        />
      )}
    </span>
  );
}
