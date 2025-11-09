/**
Neoflux.IA — NewsBot Global v1
Node script: fetch RSS, summarize & translate via OpenAI, publish via GitHub API.

USAGE: executed by GitHub Actions every 6 hours.
ENV needed:
- OPENAI_API_KEY
- GITHUB_TOKEN (or use default GITHUB_TOKEN in Actions)
- EMAIL_REPORT (optional)
- RSS_SOURCES (optional override)
*/

import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import Parser from "rss-parser";
import { Octokit } from "octokit";

const OPENAI_KEY = process.env.OPENAI_API_KEY;
const GITHUB_TOKEN = process.env.PERSONAL_GH_TOKEN || process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY; // owner/repo provided by Actions
const EMAIL_REPORT = process.env.EMAIL_REPORT || "";
const MAX_POSTS = Number(process.env.MAX_POSTS || 6);
const SITE_BASE = process.env.SITE_BASE || "https://neofluxia.netlify.app";

if(!OPENAI_KEY) {
  console.error("OPENAI_API_KEY is required");
  process.exit(1);
}

if(!GITHUB_TOKEN) {
  console.error("GITHUB token is required (GITHUB_TOKEN or PERSONAL_GH_TOKEN)");
  process.exit(1);
}

const octokit = new Octokit({ auth: GITHUB_TOKEN });
const parser = new Parser();

const config = JSON.parse(fs.readFileSync('config.example.json', 'utf-8'));
const RSS_FEEDS = (process.env.RSS_SOURCES && process.env.RSS_SOURCES.split("|")) || config.rssFeeds;
const LANGS = config.languages || ["pt","en","es","fr","de"];

function slugify(text){
  return text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'').slice(0,60);
}

async function fetchFeedItems(url){
  try{
    const feed = await parser.parseURL(url);
    return feed.items || [];
  }catch(e){
    console.warn("Feed error", url, e.message);
    return [];
  }
}

async function openai_rewrite_and_translate(title, content, targetLang){
  const system = `You are a professional editor. Rewrite and localize the article for language ${targetLang}. Provide JSON with fields: title, summary, tags (array), seo_title, seo_description.`;
  const user = `TITLE: ${title}\nCONTENT: ${content}\n\nRespond with valid JSON only.`;
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer "+OPENAI_KEY, "Content-Type":"application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{role:"system", content: system}, {role:"user", content: user}],
      max_tokens: 400
    })
  });
  const j = await resp.json();
  if(!j.choices || !j.choices[0]) return null;
  const text = j.choices[0].message.content;
  try{
    return JSON.parse(text);
  }catch(e){
    return { title: title, summary: text.slice(0,400), tags: [], seo_title: title, seo_description: text.slice(0,160) };
  }
}

async function publishMarkdown(lang, slug, content, pathInRepo){
  const branch = 'main';
  const filePath = pathInRepo;
  try{
    await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', { owner: REPO.split('/')[0], repo: REPO.split('/')[1], path: filePath, ref: branch });
    console.log("File exists, skipping:", filePath);
    return false;
  }catch(e){
    // proceed if not found
  }
  const encoded = Buffer.from(content, 'utf-8').toString('base64');
  const commitMsg = `chore(news): add ${slug} (${lang})`;
  await octokit.request('PUT /repos/{owner}/{repo}/contents/{path}', {
    owner: REPO.split('/')[0],
    repo: REPO.split('/')[1],
    path: filePath,
    message: commitMsg,
    content: encoded,
    branch
  });
  console.log("Published:", filePath);
  return true;
}

function buildMarkdown(meta, body){
  return `---
title: "${meta.title.replace(/"/g,'\"')}"
date: "${new Date().toISOString()}"
tags: ${JSON.stringify(meta.tags || [])}
description: "${(meta.seo_description || '').replace(/"/g,'\"')}"
author: "${meta.author || 'Neoflux.IA Bot'}"
---

${meta.summary}

${body}

*Fonte original:* ${meta.source || ''}
`;
}

async function run(){
  console.log("Starting NewsBot...");
  const items = [];
  for(const feed of RSS_FEEDS){
    const feedItems = await fetchFeedItems(feed);
    for(const it of feedItems) items.push({ ...it, feed });
    if(items.length >= MAX_POSTS) break;
  }
  items.sort((a,b)=> (new Date(b.pubDate||b.isoDate) - new Date(a.pubDate||a.isoDate)));
  let publishedCount = 0;
  for(const it of items.slice(0, MAX_POSTS)){
    const title = it.title || it.titleSnippet || 'Notícia';
    const content = (it.contentSnippet || it.content || it.summary || it.description) + "\n\nLink: " + (it.link || '');
    for(const lang of LANGS){
      const res = await openai_rewrite_and_translate(title, content, lang);
      if(!res) continue;
      const slug = slugify(res.title || title);
      const date = (new Date()).toISOString().slice(0,10);
      const filePath = `posts/${lang}/${date}-${slug}.md`;
      const md = buildMarkdown({
        title: res.title,
        summary: res.summary,
        tags: res.tags,
        seo_description: res.seo_description,
        author: "Neoflux.IA Bot",
        source: it.link
      }, "\n" + (it.content || it.contentSnippet || ""));
      const ok = await publishMarkdown(lang, slug, md, filePath);
      if(ok) publishedCount++;
      if(publishedCount >= MAX_POSTS) break;
    }
    if(publishedCount >= MAX_POSTS) break;
  }
  console.log("Done. Published:", publishedCount);
}

run().catch(e=>{ console.error(e); process.exit(1); });
