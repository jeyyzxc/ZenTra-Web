'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AlertCircle, ArrowUpRight, MapPin } from 'lucide-react';
import { chatbotReceptionist } from '@/config/chatbot-receptionist';
import { filterVisibleReplyActions, resolveVisibleBubbleLinks } from '@/lib/chatbot/flow-history';
import { parseFormattedBlocks, type InlineSegment } from '@/lib/chatbot/format-reply';
import type { ChatReply, ReceptionistAction } from '@/lib/chatbot/types';
import { ChatAvatar } from './ChatAvatar';
import { ChatBookingJourneyWidget } from './ChatBookingJourneyWidget';
import { ChatCalendarWidget } from './ChatCalendarWidget';
import {
  ChatDirectBookingConfirmationWidget,
  ChatDirectBookingFormWidget,
  ChatSiteVisitFormWidget,
  ChatSiteVisitSummaryWidget,
} from './ChatBookingAndVisitWidgets';
import {
  ChatEventSelectorWidget,
  ChatGuestSelectorWidget,
  ChatInquiryFormWidget,
  ChatInquirySummaryWidget,
  ChatPackageSelectorWidget,
} from './ChatInquiryWidgets';
import {
  ChatBookingGuideWidget,
  ChatFacilityShowcaseWidget,
  ChatPackageShowcaseWidget,
} from './ChatVisualWidgets';
import styles from './Chatbot.module.css';

function renderInlineSegments(segments: InlineSegment[]) {
  return segments.map((segment, index) =>
    segment.strong ? (
      <strong key={index}>{segment.text}</strong>
    ) : (
      <span key={index}>{segment.text}</span>
    ),
  );
}

function FormattedChatText({ text }: { text: string }) {
  const blocks = parseFormattedBlocks(text);
  if (!blocks.length) return null;

  return (
    <div className={styles.formattedBody}>
      {blocks.map((block, index) => {
        if (block.type === 'bullet_list') {
          return (
            <ul key={index} className={styles.formattedList}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineSegments(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'numbered_list') {
          return (
            <ol key={index} className={styles.formattedOrderedList}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineSegments(item)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={index} className={styles.formattedParagraph}>
            {renderInlineSegments(block.segments)}
          </p>
        );
      })}
    </div>
  );
}

function isPrimaryChatAction(action: ReceptionistAction): boolean {
  if (action.type === 'site_visit_decision' && action.value === 'yes') return true;
  if (action.type === 'site_visit_timing' && action.value === 'same_day') return true;
  if (
    action.type === 'start_inquiry' ||
    action.type === 'start_direct_booking' ||
    action.type === 'start_site_visit' ||
    action.type === 'start_inquiry_with_site_visit' ||
    action.type === 'confirm_handoff'
  ) {
    return true;
  }
  return false;
}

export function ChatMessageFrame({
  participant = 'receptionist',
  wide = false,
  children,
}: {
  participant?: 'receptionist' | 'visitor';
  wide?: boolean;
  children: ReactNode;
}) {
  const visitor = participant === 'visitor';
  return (
    <div className={visitor ? styles.visitorTurn : styles.assistantTurn}>
      <span className={styles.senderLabel}>{visitor ? 'You' : chatbotReceptionist.name}</span>
      <div className={styles.messageRow}>
        {!visitor && <ChatAvatar participant="receptionist" className={styles.messageAvatar} />}
        <div
          className={[styles.bubbleWrapper, wide ? styles.bubbleWrapperWide : '']
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </div>
        {visitor && <ChatAvatar participant="visitor" className={styles.messageAvatar} />}
      </div>
    </div>
  );
}

export function VisitorMessage({ message }: { message: string }) {
  return (
    <ChatMessageFrame participant="visitor">
      <div className={styles.outgoingBubble}>
        <p className={styles.messageText}>{message}</p>
      </div>
    </ChatMessageFrame>
  );
}

export function TypingMessage({ label = 'Zeni is replying…' }: { label?: string }) {
  return (
    <ChatMessageFrame participant="receptionist">
      <div className={styles.pendingBubble} role="status">
        <span className={styles.srOnly}>{label}</span>
        <span className={styles.typingDots} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </ChatMessageFrame>
  );
}

export function ReceptionistMessage({
  reply,
  question = '',
  onNavigate,
  onAction,
  disabled = false,
  isLatest = true,
}: {
  reply: ChatReply;
  question?: string;
  onNavigate: () => void;
  onAction?: (action: ReceptionistAction) => void;
  disabled?: boolean;
  isLatest?: boolean;
}) {
  const bubbleActions = filterVisibleReplyActions(reply);
  const visibleActions = isLatest ? bubbleActions : [];
  const hasInteractiveWidget = Boolean(reply.widget);
  const contextualLinks = resolveVisibleBubbleLinks(reply, question, bubbleActions);

  return (
    <ChatMessageFrame participant="receptionist" wide={hasInteractiveWidget}>
      <div
        className={[styles.incomingBubble, hasInteractiveWidget ? styles.incomingBubbleWidget : '']
          .filter(Boolean)
          .join(' ')}
      >
        {reply.degradedNotice ? (
          <div className={styles.degradedNoticeBanner} role="status">
            <AlertCircle size={16} className={styles.degradedNoticeIcon} aria-hidden="true" />
            <span>{reply.degradedNotice}</span>
          </div>
        ) : null}

        <FormattedChatText text={reply.message} />

        {reply.widget?.type === 'inquiry_form' ? (
          <ChatInquiryFormWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'event_selector' ? (
          <ChatEventSelectorWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'package_selector' ? (
          <ChatPackageSelectorWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'guest_selector' ? (
          <ChatGuestSelectorWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'calendar' ? (
          <ChatCalendarWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'inquiry_summary' ? (
          <ChatInquirySummaryWidget
            data={reply.widget}
            disabled={disabled}
            onNavigate={onNavigate}
            onAction={onAction}
          />
        ) : null}

        {reply.widget?.type === 'package_showcase' ? (
          <ChatPackageShowcaseWidget
            data={reply.widget}
            disabled={disabled}
            onNavigate={onNavigate}
            onAction={onAction}
          />
        ) : null}

        {reply.widget?.type === 'facility_showcase' ? (
          <ChatFacilityShowcaseWidget
            data={reply.widget}
            disabled={disabled}
            onNavigate={onNavigate}
            onAction={onAction}
          />
        ) : null}

        {reply.widget?.type === 'booking_guide' ? (
          <ChatBookingGuideWidget
            data={reply.widget}
            disabled={disabled}
            onNavigate={onNavigate}
            onAction={onAction}
          />
        ) : null}

        {reply.widget?.type === 'booking_journey' ? (
          <ChatBookingJourneyWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'direct_booking_form' ? (
          <ChatDirectBookingFormWidget
            data={reply.widget}
            disabled={disabled}
            onAction={onAction}
          />
        ) : null}

        {reply.widget?.type === 'booking_confirmation' ? (
          <ChatDirectBookingConfirmationWidget data={reply.widget} />
        ) : null}

        {reply.widget?.type === 'site_visit_form' ? (
          <ChatSiteVisitFormWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {reply.widget?.type === 'site_visit_summary' ? (
          <ChatSiteVisitSummaryWidget data={reply.widget} disabled={disabled} onAction={onAction} />
        ) : null}

        {visibleActions.length > 0 && (
          <div className={styles.messageActions} role="group" aria-label="Next steps">
            {visibleActions.map((action) => (
              <button
                key={`${action.type}-${action.value ?? action.label}`}
                type="button"
                className={
                  isPrimaryChatAction(action)
                    ? styles.messageActionPrimary
                    : styles.messageActionBtn
                }
                disabled={disabled || !onAction}
                onClick={() => onAction?.(action)}
              >
                {action.label}
              </button>
            ))}
          </div>
        )}

        {contextualLinks.length > 0 && (
          <div className={styles.linkChipsRow} role="group" aria-label="Related Zion pages">
            {contextualLinks.map((link) => {
              const isExternal = Boolean(link.external || /^https?:\/\//i.test(link.href));
              const isMapLink = isExternal && /google\.com\/maps/i.test(link.href);
              const chipClass =
                link.emphasis === 'primary' ? styles.linkChipPrimary : styles.linkChipSecondary;

              if (isExternal) {
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={chipClass}
                  >
                    {isMapLink ? <MapPin size={13} aria-hidden="true" /> : null}
                    <span>{link.label}</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                );
              }

              return (
                <Link key={link.href} href={link.href} onClick={onNavigate} className={chipClass}>
                  <span>{link.label}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </ChatMessageFrame>
  );
}
