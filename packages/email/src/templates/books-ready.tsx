import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles, Signoff } from './layout';

export interface BooksReadyProps {
  companyName: string;
  /** Where the button goes: onboarding, which opens at the first look. */
  firstLookUrl: string;
}

export const booksReadySubject = (p: Pick<BooksReadyProps, 'companyName'>) =>
  `Your books are ready: ${p.companyName} on StratiqAI`;

/**
 * "Your books are ready" (S6.2.4): the first read finished after the founder left the page. No figures: an
 * inbox is not the place for them. It promises only what V1 does (lesson E19).
 */
export function BooksReadyEmail(p: BooksReadyProps) {
  return (
    <EmailLayout
      preview="Nova has finished reading. Your first look is waiting."
      footer="You're getting this once, because you connected your books to StratiqAI and left before Nova finished."
    >
      <Heading as="h1" style={emailStyles.heading}>
        Your books are ready.
      </Heading>
      <Text style={emailStyles.text}>
        {`Nova has finished reading ${p.companyName}'s books and worked out your numbers.`}
      </Text>
      <Text style={emailStyles.text}>
        Open your first look to see how long your money lasts, in plain English. You can ask Nova why.
      </Text>
      <EmailButton href={p.firstLookUrl}>See your first look</EmailButton>
      <Signoff />
    </EmailLayout>
  );
}
