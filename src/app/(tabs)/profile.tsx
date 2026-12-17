import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  Receipt,
  Shield,
  Ticket,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBrandHeader } from '@/components/AppBrandHeader';
import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import {
  changePassword,
  fetchCurrentUser,
  getCachedUser,
  isSignedIn,
  signOut,
  updateProfile,
  type AuthUser,
} from '@/services/auth';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ZF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileTabScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    const cached = getCachedUser();
    setUser(cached);
    if (cached) {
      setNameInput(cached.name);
      setEmailInput(cached.email);
    }
    if (!isSignedIn()) return;
    setLoading(true);
    void fetchCurrentUser()
      .then((fresh) => {
        setUser(fresh);
        setNameInput(fresh.name);
        setEmailInput(fresh.email);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile() {
    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();
    if (!cleanName || !cleanEmail) {
      setProfileError('Full name and email address are required.');
      return;
    }
    setProfileBusy(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const updated = await updateProfile({ name: cleanName, email: cleanEmail });
      setUser(updated);
      setNameInput(updated.name);
      setEmailInput(updated.email);
      setProfileSuccess('Profile updated successfully.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setProfileError('Cannot reach the backend server.');
      } else if (error instanceof ApiError) {
        setProfileError(error.message);
      } else {
        setProfileError('Failed to update profile.');
      }
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword) {
      setPasswordError('Current and new passwords are required.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password confirmation does not match.');
      return;
    }
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordSuccess(null);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated successfully.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setPasswordError('Cannot reach the backend server.');
      } else if (error instanceof ApiError) {
        setPasswordError(error.message);
      } else {
        setPasswordError('Failed to update password.');
      }
    } finally {
      setPasswordBusy(false);
    }
  }

  function handleLogout() {
    signOut();
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView className="flex-1 bg-[#080706]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom + 104, 120),
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <AppBrandHeader section="MEMBER" />

          <Animated.View entering={FadeInDown.duration(360)}>
            {/* Z FEST Member Pass Card */}
            {loading && !user ? (
              <View className="items-center rounded-xl border border-[#242424] bg-[#121212] py-12">
                <ActivityIndicator color="#FBBF24" />
              </View>
            ) : user ? (
              <View className="overflow-hidden rounded-xl border border-[#FBBF24]/35">
                <LinearGradient
                  colors={['#19140B', '#11100E', '#0B0A09']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ padding: 20 }}>
                  <View className="flex-row items-center justify-between">
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#FBBF24]">
                      Z FEST MEMBER CARD
                    </Text>
                    <Text className="font-mono text-[10px] text-[#71717A]">
                      ID #{String(user.id).padStart(4, '0')}
                    </Text>
                  </View>

                  <View className="mt-5 flex-row items-center">
                    <View className="h-14 w-14 items-center justify-center border border-[#FBBF24]/50 bg-[#080706]">
                      <Text className="font-mono text-[18px] font-black text-[#FBBF24]">
                        {getInitials(user.name)}
                      </Text>
                    </View>
                    <View className="ml-4 flex-1">
                      <Text className="text-[20px] font-black tracking-[-0.4px] text-white">
                        {user.name}
                      </Text>
                      <View className="mt-1 flex-row items-center">
                        <Mail color="#A1A1AA" size={12} />
                        <Text className="ml-1.5 text-[12px] text-[#A1A1AA]" numberOfLines={1}>
                          {user.email}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View className="mt-5 flex-row items-center justify-between border-t border-white/10 pt-3.5">
                    <View className="flex-row items-center">
                      <Shield color="#FBBF24" size={13} />
                      <Text className="ml-1.5 font-mono text-[10px] font-bold uppercase tracking-[1.6px] text-[#FBBF24]">
                        VERIFIED {user.role.toUpperCase()}
                      </Text>
                    </View>
                    <Text className="font-mono text-[10px] tracking-[1.6px] text-white/40">
                      EDITION 2026
                    </Text>
                  </View>
                </LinearGradient>
              </View>
            ) : (
              <View className="rounded-xl border border-[#242424] bg-[#121212] p-5">
                <Text className="text-[16px] font-black text-white">Sign in to Z FEST</Text>
                <Text className="mt-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                  Sign in to book stadium seats, pay via Midtrans, and access your QR passes.
                </Text>
                <Pressable
                  className="mt-4 h-12 items-center justify-center rounded-lg bg-[#FBBF24]"
                  onPress={() => router.replace('/(auth)/login')}>
                  <Text className="text-[12px] font-black tracking-[1.5px] text-[#080706]">
                    SIGN IN
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Account Settings */}
            {user ? (
              <View className="mt-6">
                <Text className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#71717A]">
                  ACCOUNT SETTINGS
                </Text>
                <View className="gap-3">
                  {/* Edit Profile */}
                  <View className="overflow-hidden rounded-xl border border-[#242424] bg-[#121212]">
                    <Pressable
                      className="flex-row items-center p-4"
                      onPress={() => {
                        setEditOpen((v) => !v);
                        setProfileError(null);
                        setProfileSuccess(null);
                      }}>
                      <View className="h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0B0B0B]">
                        <Pencil color="#FBBF24" size={16} />
                      </View>
                      <View className="ml-3.5 flex-1">
                        <Text className="text-[14px] font-bold text-white">Edit Profile</Text>
                        <Text className="text-[11px] text-[#A1A1AA]">
                          Update display name &amp; email address
                        </Text>
                      </View>
                      {editOpen ? (
                        <ChevronUp color="#FBBF24" size={18} />
                      ) : (
                        <ChevronDown color="#71717A" size={18} />
                      )}
                    </Pressable>

                    {editOpen ? (
                      <View className="gap-3 border-t border-white/10 p-4">
                        {profileError ? (
                          <View className="rounded-lg border border-[#7F1D1D] bg-[#241111] p-3">
                            <Text className="text-[12px] text-[#FCA5A5]">{profileError}</Text>
                          </View>
                        ) : null}
                        {profileSuccess ? (
                          <View className="rounded-lg border border-[#14532D] bg-[#0F2418] p-3">
                            <Text className="text-[12px] text-[#86EFAC]">{profileSuccess}</Text>
                          </View>
                        ) : null}

                        <View>
                          <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.6px] text-[#A1A1AA]">
                            Full Name
                          </Text>
                          <TextInput
                            className="h-12 rounded-lg border border-[#2E2E2E] bg-[#0B0B0B] px-3.5 text-[14px] text-white"
                            onChangeText={setNameInput}
                            placeholder="Full name"
                            placeholderTextColor="#71717A"
                            value={nameInput}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.6px] text-[#A1A1AA]">
                            Email Address
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-12 rounded-lg border border-[#2E2E2E] bg-[#0B0B0B] px-3.5 text-[14px] text-white"
                            keyboardType="email-address"
                            onChangeText={setEmailInput}
                            placeholder="you@example.com"
                            placeholderTextColor="#71717A"
                            value={emailInput}
                          />
                        </View>

                        <Pressable
                          disabled={profileBusy}
                          className="mt-1 h-12 items-center justify-center rounded-lg bg-[#FBBF24]"
                          onPress={() => void handleSaveProfile()}>
                          {profileBusy ? (
                            <ActivityIndicator color="#080706" />
                          ) : (
                            <Text className="text-[12px] font-black tracking-[1.4px] text-[#080706]">
                              SAVE CHANGES
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    ) : null}
                  </View>

                  {/* Change Password */}
                  <View className="overflow-hidden rounded-xl border border-[#242424] bg-[#121212]">
                    <Pressable
                      className="flex-row items-center p-4"
                      onPress={() => {
                        setPasswordOpen((v) => !v);
                        setPasswordError(null);
                        setPasswordSuccess(null);
                      }}>
                      <View className="h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0B0B0B]">
                        <KeyRound color="#FBBF24" size={16} />
                      </View>
                      <View className="ml-3.5 flex-1">
                        <Text className="text-[14px] font-bold text-white">Change Password</Text>
                        <Text className="text-[11px] text-[#A1A1AA]">
                          Update your account security credentials
                        </Text>
                      </View>
                      {passwordOpen ? (
                        <ChevronUp color="#FBBF24" size={18} />
                      ) : (
                        <ChevronDown color="#71717A" size={18} />
                      )}
                    </Pressable>

                    {passwordOpen ? (
                      <View className="gap-3 border-t border-white/10 p-4">
                        {passwordError ? (
                          <View className="rounded-lg border border-[#7F1D1D] bg-[#241111] p-3">
                            <Text className="text-[12px] text-[#FCA5A5]">{passwordError}</Text>
                          </View>
                        ) : null}
                        {passwordSuccess ? (
                          <View className="rounded-lg border border-[#14532D] bg-[#0F2418] p-3">
                            <Text className="text-[12px] text-[#86EFAC]">{passwordSuccess}</Text>
                          </View>
                        ) : null}

                        <View>
                          <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.6px] text-[#A1A1AA]">
                            Current Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-12 rounded-lg border border-[#2E2E2E] bg-[#0B0B0B] px-3.5 text-[14px] text-white"
                            onChangeText={setCurrentPassword}
                            placeholder="••••••••"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={currentPassword}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.6px] text-[#A1A1AA]">
                            New Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-12 rounded-lg border border-[#2E2E2E] bg-[#0B0B0B] px-3.5 text-[14px] text-white"
                            onChangeText={setNewPassword}
                            placeholder="Min. 8 characters"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={newPassword}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.6px] text-[#A1A1AA]">
                            Confirm New Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-12 rounded-lg border border-[#2E2E2E] bg-[#0B0B0B] px-3.5 text-[14px] text-white"
                            onChangeText={setConfirmPassword}
                            placeholder="Repeat new password"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={confirmPassword}
                          />
                        </View>

                        <Pressable
                          disabled={passwordBusy}
                          className="mt-1 h-12 items-center justify-center rounded-lg bg-[#FBBF24]"
                          onPress={() => void handleChangePassword()}>
                          {passwordBusy ? (
                            <ActivityIndicator color="#080706" />
                          ) : (
                            <Text className="text-[12px] font-black tracking-[1.4px] text-[#080706]">
                              UPDATE PASSWORD
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}

            {/* Activity Shortcuts */}
            <View className="mt-6">
              <Text className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#71717A]">
                ACTIVITY
              </Text>
              <View className="gap-2.5">
                <Pressable
                  className="flex-row items-center rounded-xl border border-[#242424] bg-[#121212] p-4"
                  onPress={() => router.push('/orders')}>
                  <View className="h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0B0B0B]">
                    <Receipt color="#FBBF24" size={17} />
                  </View>
                  <View className="ml-3.5 flex-1">
                    <Text className="text-[14px] font-bold text-white">Order History</Text>
                    <Text className="text-[11px] text-[#A1A1AA]">
                      Track Midtrans payments &amp; invoices
                    </Text>
                  </View>
                  <ArrowUpRight color="#71717A" size={16} />
                </Pressable>

                <Pressable
                  className="flex-row items-center rounded-xl border border-[#242424] bg-[#121212] p-4"
                  onPress={() => router.push('/(tabs)/tickets')}>
                  <View className="h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0B0B0B]">
                    <Ticket color="#FBBF24" size={17} />
                  </View>
                  <View className="ml-3.5 flex-1">
                    <Text className="text-[14px] font-bold text-white">My Passes</Text>
                    <Text className="text-[11px] text-[#A1A1AA]">
                      Open QR e-tickets ready for stadium entry
                    </Text>
                  </View>
                  <ArrowUpRight color="#71717A" size={16} />
                </Pressable>
              </View>
            </View>

            {user ? (
              <Pressable
                className="mt-7 h-12 flex-row items-center justify-center rounded-lg border border-[#7F1D1D] bg-[#1A0D0D]"
                onPress={handleLogout}>
                <LogOut color="#FCA5A5" size={16} />
                <Text className="ml-2 text-[12px] font-black tracking-[1.4px] text-[#FCA5A5]">
                  SIGN OUT
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
