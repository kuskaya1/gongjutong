/*
 * 工具通 · 注册表与命名空间
 * 其他脚本通过 window.ToolHub 访问：register / tools / getTool / categories / categoryName。
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub = g.ToolHub || {};

  ToolHub.version = '1.0.0';

  // 分类顺序即首页 chips 顺序
  ToolHub.categories = [
    { id: 'text', name: '文本', icon: '✍️' },
    { id: 'codec', name: '编码转换', icon: '🔄' },
    { id: 'generator', name: '生成器', icon: '✨' },
    { id: 'calc', name: '计算与颜色', icon: '🧮' },
    { id: 'browser', name: '浏览器', icon: '🧭' }
  ];

  ToolHub.tools = [];
  var byId = {};
  var byCategory = {};

  ToolHub.categoryName = function (id) {
    for (var i = 0; i < ToolHub.categories.length; i++) {
      if (ToolHub.categories[i].id === id) return ToolHub.categories[i].name;
    }
    return id;
  };

  ToolHub.categoryIcon = function (id) {
    for (var i = 0; i < ToolHub.categories.length; i++) {
      if (ToolHub.categories[i].id === id) return ToolHub.categories[i].icon;
    }
    return '🔧';
  };

  /*
   * 注册一个工具。
   * def = { id, name, icon, category, keywords: string[], desc, mount(root) -> cleanup? }
   * 约定：id 必须与文件名一致；mount 只操作传入的 root；返回的函数在离开工具时被调用。
   */
  ToolHub.register = function (def) {
    if (!def || typeof def.id !== 'string' || !def.id) throw new Error('ToolHub.register: 缺少 id');
    if (typeof def.mount !== 'function') throw new Error('ToolHub.register: ' + def.id + ' 缺少 mount 函数');
    if (byId[def.id]) throw new Error('ToolHub.register: 重复注册 ' + def.id);
    if (typeof def.name !== 'string' || !def.name) throw new Error('ToolHub.register: ' + def.id + ' 缺少 name');
    var valid = false;
    for (var i = 0; i < ToolHub.categories.length; i++) {
      if (ToolHub.categories[i].id === def.category) { valid = true; break; }
    }
    if (!valid) throw new Error('ToolHub.register: ' + def.id + ' 的 category 无效：' + def.category);

    var tool = {
      id: def.id,
      name: def.name,
      icon: def.icon || '🔧',
      category: def.category,
      keywords: Array.isArray(def.keywords) ? def.keywords.slice() : [],
      desc: def.desc || '',
      mount: def.mount
    };
    ToolHub.tools.push(tool);
    byId[tool.id] = tool;
    if (!byCategory[tool.category]) byCategory[tool.category] = [];
    byCategory[tool.category].push(tool);
    return tool;
  };

  ToolHub.getTool = function (id) {
    return Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null;
  };

  ToolHub.toolsByCategory = function (categoryId) {
    if (categoryId === 'all' || !categoryId) return ToolHub.tools.slice();
    return (byCategory[categoryId] || []).slice();
  };

  // 首页搜索：空格分词，所有词都需命中（名称 / 关键词 / 描述 / id / 分类名）
  ToolHub.searchTools = function (query, categoryId) {
    var list = ToolHub.toolsByCategory(categoryId || 'all');
    var q = String(query || '').trim().toLowerCase();
    if (!q) return list;
    var tokens = q.split(/\s+/);
    return list.filter(function (t) {
      var hay = [t.name, t.id, t.desc, t.keywords.join(' '), ToolHub.categoryName(t.category)].join(' ').toLowerCase();
      for (var i = 0; i < tokens.length; i++) {
        if (hay.indexOf(tokens[i]) < 0) return false;
      }
      return true;
    });
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
