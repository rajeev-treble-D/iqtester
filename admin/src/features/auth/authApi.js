import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from '@/lib/api';

// Panel sign-in. There is deliberately no signup endpoint: a public one on an
// admin API lets anyone create an account on it. The first admin is made with
// `npm run seed:admin` in the server folder.

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: adminBaseQuery,
  tagTypes: ['Auth'],
  endpoints: (builder) => ({
    login: builder.mutation({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
      // Only when it worked. After a wrong password there is nobody new to ask
      // about, and asking anyway puts the sign-in page back on its loader,
      // which wipes the form and the error the admin needs to read.
      invalidatesTags: (_result, error) => (error ? [] : ['Auth']),
    }),
    logout: builder.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Auth'],
    }),
    // Called on every load to restore the session from the cookie, since the
    // panel cannot read the cookie itself to find out whether one exists.
    getCurrentUser: builder.query({
      query: () => '/auth/me',
      providesTags: ['Auth'],
    }),
    // Ends every other session of this account. The server answers with a new
    // cookie for this browser, so whoever made the change stays signed in.
    changePassword: builder.mutation({
      query: (body) => ({ url: '/auth/password', method: 'POST', body }),
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useGetCurrentUserQuery,
  useChangePasswordMutation,
} = authApi;
