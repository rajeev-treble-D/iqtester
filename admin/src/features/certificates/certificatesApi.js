import { createApi } from '@reduxjs/toolkit/query/react';
import { ADMIN_BASE, adminBaseQuery } from '@/lib/api';

// Certificates people paid for on the result page (server/src/services/certificates.js).

export const certificatesApi = createApi({
  reducerPath: 'certificatesApi',
  baseQuery: adminBaseQuery,
  tagTypes: ['Certificate'],
  endpoints: (builder) => ({
    // status: 'paid' | 'pending' | 'all'
    getCertificates: builder.query({
      query: ({ status, page }) => `/certificates?status=${encodeURIComponent(status)}&page=${page}`,
      providesTags: ['Certificate'],
    }),
    // Email a paid certificate again, to the address on it.
    resendCertificate: builder.mutation({
      query: (id) => ({ url: `/certificates/${encodeURIComponent(id)}/resend`, method: 'POST' }),
      invalidatesTags: ['Certificate'],
    }),
  }),
});

/** The PDF, as a link: the browser sends the session cookie with it and saves the file. */
export const certificatePdfUrl = (id) => `${ADMIN_BASE}/certificates/${encodeURIComponent(id)}/pdf`;

export const { useGetCertificatesQuery, useResendCertificateMutation } = certificatesApi;
