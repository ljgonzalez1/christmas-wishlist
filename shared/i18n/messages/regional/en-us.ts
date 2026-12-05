import type { MessageOverrides } from '../../message-types'

/** American English: only the texts that differ from the British base dictionary (color, canceled, pants…). */
export const en_US: MessageOverrides = {
  giftForm: { variant: 'Size / color / model' },
  giftDetail: { variant: 'Size/color/model' },
  split: { cancelled: 'Invitation canceled.', stateCancelled: 'been canceled', st: { cancelled: 'Canceled' } },
  profile: { pants: 'Pants {size}' },
  settings: { pants: 'Pants size', phone: 'Cell phone' },
  validation: { postal: 'Invalid ZIP code' },
  mail: {
    splitCancelled: {
      subject: 'The shared gift “{gift}” was canceled',
      title: 'Shared gift canceled',
      intro: 'The reservation of “{gift}” was released, so the split gift was canceled.',
    },
    test: { intro: 'This is a test email sent from the administration panel. If you can see it with images and colors, everything is set up correctly.' },
  },
  notifications: { split_cancelled: 'Shared gift canceled' },
  about: { credits: 'Made with love by Luis González · MIT license' },
}
