import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, CalendarDays, Clock, Compass, User } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import {
  estimateReadMinutes,
  fetchArticleBySlug,
  formatArticleDate,
  getArticleCover,
  type ApiArticle,
} from '@/services/articles';

function ArticleBody({ content }: { content: string }) {
  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  let sectionNum = 0;

  return (
    <View className="mt-6">
      {blocks.map((block, idx) => {
        if (block.startsWith('### ')) {
          return (
            <Text key={idx} className="mt-5 text-[16px] font-extrabold text-white">
              {block.slice(4).trim()}
            </Text>
          );
        }

        if (block.startsWith('## ')) {
          sectionNum += 1;
          return (
            <View key={idx} className="mt-7 border-t border-[#262626] pt-5">
              <Text className="font-mono text-[10px] font-bold tracking-[2px] text-[#FBBF24]">
                SECTION {String(sectionNum).padStart(2, '0')}
              </Text>
              <Text className="mt-1 text-[20px] font-black leading-[26px] text-white">
                {block.slice(3).trim()}
              </Text>
            </View>
          );
        }

        if (block.startsWith('> ')) {
          const quote = block
            .split('\n')
            .map((line) => line.replace(/^>\s?/, '').trim())
            .join(' ');
          return (
            <View
              key={idx}
              className="my-5 border-l-2 border-[#FBBF24] bg-[#161410] px-4 py-3.5">
              <Text className="text-[14px] font-semibold italic leading-[22px] text-[#FDE68A]">
                &ldquo;{quote}&rdquo;
              </Text>
            </View>
          );
        }

        const lines = block.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- ') || l.startsWith('* '))) {
          return (
            <View
              key={idx}
              className="my-4 gap-2.5 rounded-xl border border-[#262626] bg-[#141414] p-4">
              {lines.map((line, li) => (
                <View key={li} className="flex-row items-start">
                  <View className="mr-3 mt-2 h-1.5 w-1.5 bg-[#FBBF24]" />
                  <Text className="flex-1 text-[13.5px] leading-[21px] text-[#D4D4D8]">
                    {line.slice(2).trim()}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <Text key={idx} className="mt-4 text-[14px] leading-[23px] text-[#D4D4D8]">
            {block}
          </Text>
        );
      })}
    </View>
  );
}

export default function MobileArticleDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [article, setArticle] = useState<ApiArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadArticle = useCallback(async () => {
    if (!slug) {
      setErrorMessage('Article slug is missing.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const detail = await fetchArticleBySlug(slug);
      setArticle(detail);
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Cannot reach backend server. Check your connection.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load article.');
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadArticle();
  }, [loadArticle]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#0B0B0B]">
        <StatusBar style="light" />
        <ActivityIndicator color="#FBBF24" size="large" />
        <Text className="mt-3 text-[13px] text-[#A1A1AA]">Loading article...</Text>
      </SafeAreaView>
    );
  }

  if (errorMessage || !article) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#0B0B0B] px-6">
        <StatusBar style="light" />
        <Text className="text-center text-[14px] font-semibold text-[#FCA5A5]">
          {errorMessage ?? 'Article not found.'}
        </Text>
        <View className="mt-5 flex-row gap-3">
          <Pressable
            className="rounded-xl border border-[#303030] px-5 py-3"
            onPress={() => router.back()}>
            <Text className="text-[12px] font-bold text-white">BACK</Text>
          </Pressable>
          <Pressable
            className="rounded-xl bg-[#FBBF24] px-5 py-3"
            onPress={() => void loadArticle()}>
            <Text className="text-[12px] font-extrabold text-[#0B0B0B]">RETRY</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const dateLabel = formatArticleDate(article.published_at ?? article.created_at);
  const readMins = estimateReadMinutes(article.content);

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center' }}
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <View className="h-[260px]">
            <Image
              contentFit="cover"
              source={{ uri: getArticleCover(article.cover_image) }}
              style={StyleSheet.absoluteFill}
              transition={250}
            />
            <LinearGradient
              colors={['rgba(11,11,11,0.25)', 'rgba(11,11,11,0.55)', '#0B0B0B']}
              locations={[0, 0.55, 1]}
              style={StyleSheet.absoluteFill}
            />
            <Pressable
              accessibilityLabel="Go back"
              className="absolute left-5 top-4 h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-black/65"
              onPress={() => router.back()}>
              <ArrowLeft color="#FFFFFF" size={18} />
            </Pressable>

            <View className="absolute bottom-4 left-5 right-5">
              <View className="mb-2 self-start border border-[#FBBF24]/50 bg-[#0B0B0B]/85 px-2.5 py-1">
                <Text className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#FBBF24]">
                  {article.category}
                </Text>
              </View>
              <Text className="text-[24px] font-black leading-[29px] tracking-[-0.5px] text-white">
                {article.title}
              </Text>
            </View>
          </View>

          <Animated.View className="px-5 pb-10 pt-3" entering={FadeInDown.duration(340)}>
            <View className="flex-row flex-wrap items-center gap-4 border-y border-[#242424] py-3">
              <View className="flex-row items-center">
                <User color="#FBBF24" size={13} />
                <Text className="ml-1.5 text-[11px] font-bold text-white">
                  {article.author_name}
                </Text>
              </View>
              {dateLabel ? (
                <View className="flex-row items-center">
                  <CalendarDays color="#A1A1AA" size={13} />
                  <Text className="ml-1.5 text-[11px] text-[#A1A1AA]">{dateLabel}</Text>
                </View>
              ) : null}
              <View className="flex-row items-center">
                <Clock color="#A1A1AA" size={13} />
                <Text className="ml-1.5 text-[11px] text-[#A1A1AA]">{readMins} min read</Text>
              </View>
            </View>

            {article.excerpt ? (
              <Text className="mt-4 text-[14px] font-medium leading-[22px] text-[#A1A1AA]">
                {article.excerpt}
              </Text>
            ) : null}

            <ArticleBody content={article.content} />

            <Pressable
              onPress={() => router.push('/(tabs)/explore')}
              className="mt-8 flex-row items-center justify-center rounded-xl bg-[#FBBF24] py-3.5">
              <Compass color="#0B0B0B" size={16} />
              <Text className="ml-2 text-[12px] font-black tracking-[1.5px] text-[#0B0B0B]">
                EXPLORE LIVE CONCERTS
              </Text>
            </Pressable>
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
