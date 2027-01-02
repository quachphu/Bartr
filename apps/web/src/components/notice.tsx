import { Icon } from './icon';
import styles from './notice.module.css';

type NoticeProps = { tone: 'warning' | 'error'; title: string; text?: string };

/** The same colored notice as in the app. */
export function Notice({ tone, title, text }: NoticeProps) {
  return (
    <div className={`${styles.notice} ${styles[tone]}`}>
      <Icon name="alert" size={20} />
      <div>
        <p className="text-label">{title}</p>
        {text && <p className="text-small">{text}</p>}
      </div>
    </div>
  );
}
