import type { IconName } from '@bartr/design-tokens';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Icon } from './icon';
import styles from './page.module.css';

type PageTitleProps = { title: string; text?: string; small?: string; children?: ReactNode };

export function PageTitle({ title, text, small, children }: PageTitleProps) {
  return (
    <div className={styles.title}>
      <h1 className="text-h1">{title}</h1>
      {text && <p className="text-body-lg muted">{text}</p>}
      {small && <p className="text-small muted">{small}</p>}
      {children}
    </div>
  );
}

/** A picture over the whole width. It is decoration, so screen readers skip it. */
export function WidePhoto({ photo }: { photo: StaticImageData }) {
  return <Image src={photo} alt="" sizes="100vw" preload className={styles.widePhoto} />;
}

type SectionProps = { title?: string; text?: string; tinted?: boolean; children: ReactNode };

export function Section({ title, text, tinted = false, children }: SectionProps) {
  return (
    <section className={`${styles.section} ${tinted ? styles.tinted : ''}`}>
      {title && (
        <div className={styles.heading}>
          <h2 className="text-h2">{title}</h2>
          {text && <p className="text-body-lg muted">{text}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

type Point = { readonly title: string; readonly text: string; readonly icon?: IconName };

type ColumnsProps = {
  points: readonly Point[];
  lined?: boolean;
  /** Without a heading above them, the points themselves are the headings of the section. */
  isMain?: boolean;
  /** Numbers that should be seen first. */
  isFigures?: boolean;
};

export function Columns({ points, lined, isMain, isFigures }: ColumnsProps) {
  const Title = isMain ? 'h2' : 'h3';
  const look = isFigures ? 'text-h1' : isMain ? 'text-h2' : 'text-h3';
  const words = isFigures || isMain ? 'text-body-lg' : 'text-body';
  return (
    <div className={`${styles.columns} ${lined ? styles.lined : ''}`}>
      {points.map(({ title, text, icon }) => (
        <div key={title}>
          {icon && <Icon name={icon} size={32} />}
          <Title className={look}>{title}</Title>
          <p className={`${words} muted`}>{text}</p>
        </div>
      ))}
    </div>
  );
}

type PictureAndWordsProps = {
  title: string;
  step?: string;
  text: readonly string[];
  photo: StaticImageData;
  /** Only for a picture that shows something the words do not say. */
  alt?: string;
  /** A picture of the app keeps its shape. A photo fills a square. */
  isScreen?: boolean;
  /** On a wide screen the words stand on the left. */
  wordsFirst?: boolean;
  tinted?: boolean;
  children?: ReactNode;
};

export function PictureAndWords(props: PictureAndWordsProps) {
  const { title, step, text, photo, alt = '', isScreen, wordsFirst, tinted, children } = props;
  return (
    <section
      className={`${styles.section} ${styles.split} ${tinted ? styles.tinted : ''} ${wordsFirst ? styles.wordsFirst : ''}`}
    >
      <Image
        src={photo}
        alt={alt}
        sizes="(min-width: 900px) 560px, 100vw"
        className={isScreen ? styles.screen : styles.photo}
      />
      <div className={styles.words}>
        {step && <p className={`text-label ${styles.step}`}>{step}</p>}
        <h2 className="text-h2">{title}</h2>
        {text.map((paragraph) => (
          <p key={paragraph} className="text-body-lg muted">
            {paragraph}
          </p>
        ))}
        {children}
      </div>
    </section>
  );
}

type Row = { readonly href: string; readonly title: string; readonly text: string };

export function LinkList({ rows }: { rows: readonly Row[] }) {
  return (
    <ul className={styles.list}>
      {rows.map(({ href, title, text }) => (
        <li key={title}>
          <Link href={href}>
            <span>
              <span className="text-h3">{title}</span>
              <span className="text-body muted">{text}</span>
            </span>
            <Icon name="chevronRight" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type ClosingProps = { title: string; text?: string; children: ReactNode };

/** The dark band at the end of a page, with the one next step. */
export function Closing({ title, text, children }: ClosingProps) {
  return (
    <section className={`${styles.section} ${styles.closing}`}>
      <h2 className="text-h2">{title}</h2>
      {text && <p className="text-body-lg">{text}</p>}
      {children}
    </section>
  );
}

export const closingButton = `button ${styles.closingButton}`;
