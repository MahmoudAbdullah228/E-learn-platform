import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { usePublicToast } from '@/components/public/publicToastContext';
import { parseApiError } from '@/lib/apiError';
import { wishlistApi } from './wishlistApi';
import { takeWishlistIntent } from './wishlistIntent';

export function WishlistLoginContinuation() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const { pathname, search, hash } = useLocation();
  const { showToast } = usePublicToast();

  useEffect(() => {
    if (!user || (pathname !== '/' && !/^\/courses(?:\/[^/]+)?\/?$/i.test(pathname))) return;
    const courseId = takeWishlistIntent(`${pathname}${search}${hash}`);
    if (!courseId) return;
    if (!user.roles.includes('student')) {
      showToast('Saved courses are available to student accounts.', 'info');
      return;
    }
    const save = dispatch(wishlistApi.endpoints.setCourseSaved.initiate({ accountId: user.id, courseId, saved: true }, { track: false }));
    void save.unwrap().then(() => showToast('Course saved.', 'success'), error => showToast(parseApiError(error).message, 'error'));
  }, [dispatch, hash, pathname, search, showToast, user]);
  return null;
}
