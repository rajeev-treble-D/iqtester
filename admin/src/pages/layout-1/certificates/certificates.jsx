import { useState } from 'react';
import { AlertTriangle, Award, Clock, Download, IndianRupee, MailWarning, Send } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/api';
import {
  certificatePdfUrl,
  useGetCertificatesQuery,
  useResendCertificateMutation,
} from '@/features/certificates/certificatesApi';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTable } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Toolbar,
  ToolbarDescription,
  ToolbarHeading,
  ToolbarPageTitle,
} from '@/components/layouts/layout-1/components/toolbar';

// ₹99, ₹1,250.50: paise only when there are any.
const money = (paise, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);

const when = (iso) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
        new Date(iso),
      )
    : '';

const ordinal = (n) => {
  const tens = n % 100;
  return `${n}${tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')}`;
};

const LISTS = [
  { id: 'paid', label: 'Paid' },
  { id: 'pending', label: 'Not paid' },
  { id: 'all', label: 'All' },
];

function Tile({ icon: Icon, label, value, hint, tone }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-lg ${
            tone === 'warn' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'
          }`}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <div className="text-2xl font-semibold leading-none tabular-nums text-mono">{value}</div>
          <div className="mt-1.5 text-sm text-secondary-foreground">{label}</div>
          {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  );
}

function EmailBadge({ certificate }) {
  if (certificate.status !== 'paid') {
    return (
      <Badge variant="secondary" appearance="light" size="sm">
        Not paid
      </Badge>
    );
  }
  if (certificate.emailStatus === 'sent') {
    return (
      <Badge variant="success" appearance="light" size="sm">
        Sent{certificate.emailCount > 1 ? ` ×${certificate.emailCount}` : ''}
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" appearance="light" size="sm" title={certificate.emailError ?? undefined}>
      {certificate.emailStatus === 'failed' ? 'Failed' : 'Not sent'}
    </Badge>
  );
}

function CertificateTable({ certificates, busyId, onResend }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[220px]">Name and email</TableHead>
          <TableHead className="min-w-[170px]">Certificate</TableHead>
          <TableHead className="w-[90px] text-end">Score</TableHead>
          <TableHead className="w-[110px] text-end">Amount</TableHead>
          <TableHead className="min-w-[150px]">Paid</TableHead>
          <TableHead className="w-[100px]">Email</TableHead>
          <TableHead className="w-[200px] text-end">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {certificates.map((c) => (
          <TableRow key={c.id}>
            <TableCell>
              <div className="font-medium break-words">{c.name}</div>
              <div className="text-xs text-muted-foreground break-all">{c.email}</div>
            </TableCell>
            <TableCell>
              <div className="font-mono text-xs">{c.number}</div>
              <div className="text-xs text-muted-foreground">{c.quizTitle}</div>
            </TableCell>
            <TableCell className="text-end tabular-nums">
              {c.score}
              <div className="text-xs text-muted-foreground">{ordinal(c.percentile)} percentile</div>
            </TableCell>
            <TableCell className="text-end tabular-nums">
              {money(c.amount, c.currency)}
              {c.mode === 'test' && <div className="text-xs text-muted-foreground">test</div>}
            </TableCell>
            <TableCell className="text-sm">
              {c.status === 'paid' ? (
                <>
                  {when(c.paidAt)}
                  <div className="font-mono text-xs text-muted-foreground break-all">{c.paymentId}</div>
                </>
              ) : (
                <span className="text-muted-foreground">Asked {when(c.createdAt)}</span>
              )}
            </TableCell>
            <TableCell>
              <EmailBadge certificate={c} />
              {c.emailStatus === 'failed' && c.emailError && (
                <div className="mt-1 line-clamp-2 text-xs text-destructive break-words">{c.emailError}</div>
              )}
            </TableCell>
            <TableCell className="text-end">
              {c.status === 'paid' && (
                <div className="flex items-center justify-end gap-1">
                  <Button variant="ghost" size="sm" asChild>
                    <a href={certificatePdfUrl(c.id)} download>
                      <Download />
                      PDF
                    </a>
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busyId === c.id} onClick={() => onResend(c)}>
                    <Send />
                    {busyId === c.id ? 'Sending...' : 'Send again'}
                  </Button>
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function CertificatesPage() {
  const [status, setStatus] = useState('paid');
  const [page, setPage] = useState(1);
  const { data, error, isLoading, isFetching } = useGetCertificatesQuery({ status, page });
  const [resend] = useResendCertificateMutation();
  const [busyId, setBusyId] = useState(null);

  async function onResend(certificate) {
    setBusyId(certificate.id);
    try {
      const updated = await resend(certificate.id).unwrap();
      if (updated.emailStatus === 'sent') toast.success(`Sent to ${updated.email}.`);
      else toast.error(`It could not be sent: ${updated.emailError ?? 'unknown error'}`);
    } catch (err) {
      if (err?.status !== 401) toast.error(errorMessage(err, 'That did not work'));
    } finally {
      setBusyId(null);
    }
  }

  const summary = data?.summary;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <Helmet>
        <title>Certificates - IQ Test Admin</title>
      </Helmet>

      <div className="container">
        <Toolbar>
          <ToolbarHeading>
            <ToolbarPageTitle>Certificates</ToolbarPageTitle>
            <ToolbarDescription>
              Bought on the result page of a scored quiz and emailed as a PDF once the payment is confirmed.
            </ToolbarDescription>
          </ToolbarHeading>
        </Toolbar>

        {error && error.status !== 401 && (
          <Alert variant="destructive" appearance="light" className="mb-5">
            <AlertIcon>
              <AlertTriangle />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>The certificates could not be loaded</AlertTitle>
              <AlertDescription>{errorMessage(error)}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {data?.delivery === 'outbox' && (
          <Alert variant="warning" appearance="light" className="mb-5">
            <AlertIcon>
              <AlertTriangle />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>Emails are not being sent</AlertTitle>
              <AlertDescription>
                No SMTP server is set (SMTP_URL in server/.env), so each certificate email is saved as a file in the
                server&apos;s outbox folder instead of going to the buyer.
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[92px] rounded-xl" />
            ))}
          </div>
        ) : (
          summary && (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <Tile icon={Award} label="Paid certificates" value={summary.paid} />
              <Tile
                icon={IndianRupee}
                label="Collected"
                value={money(summary.collected.live)}
                hint={summary.collected.test > 0 ? `plus ${money(summary.collected.test)} in test mode` : undefined}
              />
              <Tile icon={Clock} label="Asked for, not paid" value={summary.pending} />
              <Tile
                icon={MailWarning}
                label="Emails that failed"
                value={summary.emailFailed}
                hint={summary.emailFailed > 0 ? 'Use "Send again" on each' : undefined}
                tone={summary.emailFailed > 0 ? 'warn' : undefined}
              />
            </div>
          )
        )}

        <Card className="mt-7.5">
          <CardHeader className="py-3.5">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={status}
              onValueChange={(next) => {
                if (!next) return;
                setStatus(next);
                setPage(1);
              }}
              aria-label="Show"
            >
              {LISTS.map((list) => (
                <ToggleGroupItem key={list.id} value={list.id} className="px-2.5">
                  {list.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </CardHeader>

          {isLoading ? (
            <CardContent>
              <Skeleton className="h-48 rounded-lg" />
            </CardContent>
          ) : data?.certificates.length === 0 ? (
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              {status === 'paid' ? 'No certificates have been paid for yet.' : 'Nothing here.'}
            </CardContent>
          ) : (
            data && (
              <CardTable className={isFetching ? 'opacity-60' : undefined}>
                <CertificateTable certificates={data.certificates} busyId={busyId} onResend={onResend} />
              </CardTable>
            )
          )}

          {data && pages > 1 && (
            <CardFooter className="justify-between gap-3 text-sm text-muted-foreground">
              <span className="tabular-nums">
                Page {page} of {pages} ({data.total})
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Newer
                </Button>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                  Older
                </Button>
              </div>
            </CardFooter>
          )}
        </Card>
      </div>
    </>
  );
}
