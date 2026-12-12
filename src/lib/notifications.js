import { supabase } from '@/lib/supabase';

/**
 * Creates and stores a notification record in Supabase.
 * Fails gracefully so callers are never blocked if database is unreachable.
 *
 * @param {Object} options
 * @param {string} options.title - The title of the notification (e.g. "Portfolio v2")
 * @param {string} [options.message] - Description (defaults to "{title} new arrived")
 * @param {('project'|'open_source'|'blog'|'work'|'custom'|'announcement'|'domain_update')} [options.type='custom']
 * @param {string} [options.link] - URL / route path
 * @param {string} [options.image_url] - Optional thumbnail image URL
 * @param {boolean} [options.visible=true]
 */
export async function createNotification({
  title,
  message,
  type = 'custom',
  link = '',
  image_url = '',
  visible = true,
}) {
  if (!title) return null;

  try {
    const defaultMessage = '';
    const payload = {
      title: title.trim(),
      message: message && message.trim() ? message.trim() : defaultMessage,
      type: type || 'custom',
      link: link ? link.trim() : '',
      image_url: image_url ? image_url.trim() : '',
      visible: Boolean(visible),
    };

    const { data, error } = await supabase
      .from('notifications')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.warn('[notifications] Failed to insert notification (table may need migration):', error.message);
      return null;
    }

    return data;
  } catch (err) {
    console.warn('[notifications] Error creating notification:', err.message);
    return null;
  }
}
