(function() {
  'use strict';

  // List of available weights (lacks fixed weight bars)
  const weights = [
    { weight: 2.5, name: '2,5 kg', pairs: 2 },
    { weight: 1.5, name: '1,5 kg', pairs: 2 },
    { weight: 1.25, name: '1,25 kg', pairs: 2 },
    { weight: 1.0, name: '1 kg', pairs: 2 },
    { weight: 0.5, name: '0,5 kg', pairs: 2 }
  ];
  // Two matching handles are available for each bar type.
  const bars = [
    { name: 'svart', weight: 1.6, fixed: false, quantity: 2 },
    { name: 'silver', weight: 1.8, fixed: false, quantity: 2 },
    { name: 'fast - 2 kg', weight: 2.0, fixed: true, quantity: 2 },
    { name: 'fast - 3 kg', weight: 3.0, fixed: true, quantity: 2 },
    { name: 'fast - 6 kg', weight: 6.0, fixed: true, quantity: 2 }
  ];

  // Some useful elements and stuff
  const the_select = document.querySelector('#all_bars'),
    recipe_div = document.querySelector('#weight_combo_all'),
    total_div = document.querySelector('#total'),
    closest_div = document.querySelector('#closest'),
    input_div = document.querySelector('#input_feedback'),
    custom_input = document.querySelector('#custom_input'),
    unit_radio_lbs = document.querySelector('#unit-radio-one'),
    all_radios = document.querySelectorAll('.unit_switch'),
    bar_radios = document.querySelectorAll('.bar_switch'),
    unit_radios = document.querySelectorAll('.unit_switch'),
    weight_selects = document.querySelectorAll('.weight_select'),
    unit_label = document.querySelector('#unit_label'),
    pair_checkbox = document.querySelector('#build_pair'),
    save_button = document.querySelector('#save_combo'),
    reset_button = document.querySelector('#reset');

  // Function from https://github.com/jgallen23/combinations/blob/master/index.js
  const getWeightCombos = function(a, max, min) {
    min = min || 1;
    max = max < a.length ? max : a.length;
    const fn = function(n, src, got, all) {
      if (n == 0) {
        if (got.length > 0) {
          all[all.length] = got;
        }
        return;
      }
      for (let j = 0; j < src.length; j++) {
        fn(n - 1, src.slice(j + 1), got.concat([src[j]]), all);
      }
      return;
    };
    const all = [];
    for (let i = min; i <= max; i++) {
      fn(i, a, [], all);
    }
    return all;
  };

  let all_combos = [];
  let active_option = null;

  // New version handling all bars listed in in-data
  const populateCombosArray = function() {
    all_combos = [];

    const weight_combos = getWeightCombos(weights, 5);

    for (let row of weight_combos) {
      const combo_sum = row.reduce((a, b) => a + b.weight, 0) * 2;
      row.unshift({ total: combo_sum });
    }
    bars.forEach(bar => {
      if (!bar.fixed) {
        const weight_combos_copy = JSON.parse(JSON.stringify(weight_combos));
        weight_combos_copy.forEach(combo => {
          combo[0].bar = bar.name;
          combo[0].total += bar.weight;
          all_combos.push(combo);
        });
      } else {
        const fixed_bar = [];
        const fixed_bar_data = { total: bar.weight, bar: bar.name, fixed: true };
        fixed_bar.push(fixed_bar_data);
        all_combos.push(fixed_bar);
      }
    });

    function comparator(a, b) {
      if (a[0].total < b[0].total) return -1;
      if (a[0].total > b[0].total) return 1;
      return 0;
    }

    all_combos = all_combos.sort(comparator);
  };

  // One function for all radios
  const getRadio = function(radios) {
    for (let radio of radios) {
      if (radio.checked) return radio.value;
    }
  };

  // Function that generates the select(s) with the available options. Needs to consider saved combos.
  const renderSelects = function() {
    populateCombosArray();

    for (let select of weight_selects) {
      while (select.options.length) {
        select.remove(0);
      }

      const unit = getRadio(unit_radios),
        bar = getRadio(bar_radios),
        neededHandles = pair_checkbox.checked ? 2 : 1,
        saved = Array.from(document.querySelectorAll('#saved_combos .weight_combo')),
        availableCombos = all_combos.filter(combo => {
          const comboBar = combo[0].bar;
          if (bar !== 'alla' && comboBar !== bar) return false;

          const barData = bars.find(item => item.name === comboBar);
          const usedHandles = saved.reduce((sum, item) => sum + (item.dataset.barUse === comboBar ? Number(item.dataset.dumbbells || 1) : 0), 0);
          if (!barData || usedHandles + neededHandles > barData.quantity) return false;

          const recipe = combo.filter(item => item.weight).map(item => String(item.weight));
          return recipe.every(weight => {
            const weightData = weights.find(item => String(item.weight) === weight);
            const usedPairs = saved.reduce((sum, item) => {
              const savedRecipe = JSON.parse(item.dataset.recipe || '[]').map(String);
              return sum + (savedRecipe.includes(weight) ? Number(item.dataset.dumbbells || 1) : 0);
            }, 0);
            return weightData && usedPairs + neededHandles <= weightData.pairs;
          });
        }),
        options = [];

      availableCombos.forEach((combo, i) => {
        const option = new Option();
        option.dataset.kg = combo[0].total;
        option.dataset.lbs = (option.dataset.kg * 2.20462262).toFixed(1);
        option.dataset.bar = combo[0].bar;
        option.dataset.id = i + 1;
        const recipe = [];
        for (let obj of combo) {
          if (obj.weight) {
            recipe.push(obj.weight.toString());
          }
        }
        if (recipe.length > 0) {
          option.dataset.recipe = JSON.stringify(recipe);
          option.text = (option.dataset[unit] + ' ' + unit + ' (' + option.dataset.bar + ' + ' + recipe.join(' + ') + ')').replace(/\./g, ',');
        } else {
          option.text = (option.dataset[unit] + ' ' + unit + ' (' + option.dataset.bar + ')').replace(/\./g, ',');
          option.dataset.fixed = true;
        }

        select.add(option);
        options.push(option);
      });

      const preset = new Option('Välj önskad vikt i ' + unit, 0, true, true);

      if (options.length === 0) {
        preset.text = 'Inga hantlar lediga';
        preset.disabled = true;
      }

      preset.dataset.id = '-1';
      preset.dataset.kg = '0';
      preset.dataset.lbs = '0';
      preset.dataset.bar = '0';
      preset.dataset.recipe = '["0"]';
      select.add(preset, select[0]);
    }
    //changeLabel()
    custom_input.focus();
  };

  const formatWeight = value => Number(value).toLocaleString('sv-SE', { maximumFractionDigits: 2 });
  const formatTotal = value => Number(value).toLocaleString('sv-SE', { maximumFractionDigits: 1 });

  // Keep the readable recipe separate from the compact dumbbell symbol.
  const createCombinationHtml = function(input) {
    const combo = document.createElement('div');
    combo.className = 'weight_combo border';
    combo.dataset.bar = input.dataset.bar;
    const isPair = pair_checkbox.checked;
    const count = isPair ? 2 : 1;
    const kg = Number(input.dataset.kg);
    const lbs = Number(input.dataset.lbs);
    const recipe = input.dataset.recipe ? JSON.parse(input.dataset.recipe) : [];
    combo.dataset.barUse = input.dataset.bar;
    combo.dataset.dumbbells = String(count);
    combo.dataset.recipe = JSON.stringify(recipe);

    const titleWrapper = document.createElement('div');
    titleWrapper.className = 'set-title-wrapper';
    const title = document.createElement('span');
    title.className = 'set-title';
    title.textContent = `${formatTotal(lbs)} lbs / ${formatTotal(kg)} kg`;
    titleWrapper.appendChild(title);
    combo.appendChild(titleWrapper);

    const recipeLine = document.createElement('div');
    recipeLine.className = 'recipe-line';
    const bar = document.createElement('span');
    bar.className = `bar ${input.dataset.bar.replace(/\s-.*/, '')} ${input.dataset.bar.replace(/.*\s-\s|\s/g, '')}`;
    bar.dataset.bar = input.dataset.bar;
    bar.textContent = input.dataset.bar;
    recipeLine.appendChild(bar);

    recipe.forEach(weight => {
      const separator = document.createElement('span');
      separator.className = 'separator';
      separator.textContent = '+';
      const weightBadge = document.createElement('span');
      weightBadge.className = 'weight';
      weightBadge.dataset.weight = String(weight);
      weightBadge.textContent = formatWeight(weight);
      weightBadge.title = `${formatWeight(weight)} kg per sida`;
      recipeLine.append(separator, weightBadge);
    });
    combo.appendChild(recipeLine);

    const symbols = document.createElement('div');
    symbols.className = 'dumbbell-symbols';
    const isFixed = input.dataset.fixed === 'true';
    for (let index = 0; index < count; index += 1) {
      const symbol = document.createElement('div');
      symbol.className = `dumbbell-symbol ${isFixed ? 'fixed' : input.dataset.bar.includes('silver') ? 'silver' : 'black'}`;
      symbol.setAttribute('role', 'img');
      symbol.setAttribute('aria-label', isFixed
        ? `Fast hantel, ${formatWeight(kg)} kg`
        : `Hantel ${index + 1} med ${recipe.length} skivor på varje sida`);
      const handle = document.createElement('span');
      handle.className = 'symbol-handle';
      if (isFixed) {
        const leftHead = document.createElement('span');
        leftHead.className = 'fixed-head';
        const rightHead = document.createElement('span');
        rightHead.className = 'fixed-head';
        [leftHead, rightHead].forEach(head => {
          head.dataset.weight = String(kg);
          head.setAttribute('aria-hidden', 'true');
        });
        symbol.append(leftHead, handle, rightHead);
      } else {
        const left = document.createElement('span');
        left.className = 'symbol-stack';
        const right = document.createElement('span');
        right.className = 'symbol-stack';
        for (const stack of [left, right]) {
          for (const weight of recipe) {
            const plate = document.createElement('i');
            plate.dataset.size = String(weight);
            plate.setAttribute('aria-hidden', 'true');
            stack.appendChild(plate);
          }
        }
        symbol.append(left, handle, right);
      }
      symbols.appendChild(symbol);
    }
    combo.appendChild(symbols);

    const detail = document.createElement('div');
    detail.className = 'combo-detail';
    const counts = document.createElement('span');
    counts.textContent = recipe.length ? `${recipe.length} skivor per sida · ${count} ${count === 1 ? 'hantel' : 'hantlar'} (${recipe.length * 2 * count} skivor totalt)` : `${count} ${count === 1 ? 'hantel' : 'hantlar'} utan lösa skivor`;
    detail.append(counts);
    combo.appendChild(detail);

    total_div.replaceChildren();
    const perDumbbell = document.createElement('strong');
    perDumbbell.textContent = `${formatTotal(lbs)} lbs / ${formatTotal(kg)} kg per hantel`;
    total_div.appendChild(perDumbbell);
    if (isPair) {
      const totalPair = document.createElement('span');
      totalPair.textContent = `Par totalt: ${formatTotal(lbs * 2)} lbs / ${formatTotal(kg * 2)} kg`;
      total_div.appendChild(totalPair);
    }
    return combo;
  };

  const showOption = option => {
    if (!option || option.dataset.id == -1) return;
    active_option = option;
    recipe_div.replaceChildren(createCombinationHtml(option));
    save_button.disabled = false;
  };

  pair_checkbox.addEventListener('change', () => {
    active_option = null;
    custom_input.value = '';
    the_select.selectedIndex = 0;
    input_div.innerHTML = '&nbsp;';
    closest_div.innerHTML = '&nbsp;';
    recipe_div.innerHTML = '<span class="dimmed">Välj önskad vikt</span>';
    total_div.replaceChildren();
    save_button.disabled = true;
    renderSelects();
  });

  // Re-renders selects when unit is changed
  for (let radio of all_radios) {
    radio.addEventListener('change', function() {
      renderSelects();
      changeLabel();
    });
  }

  // Update the label for the all_bars select dynamically
  const updateAllBarsLabel = () => {
    const selectedBar = getRadio(bar_radios);
    const allBarsLabel = document.querySelector("label[for='all_bars']");
    if (selectedBar === 'alla') {
      allBarsLabel.textContent = 'Alla vikter';
    } else {
      allBarsLabel.textContent = `Vikter för ${selectedBar}`;
    }
  };

  // Add listener to update the label when bar selection changes
  for (let radio of bar_radios) {
    radio.addEventListener('change', function () {
      renderSelects();
      updateAllBarsLabel();
    });
  }

  // Initial label update
  updateAllBarsLabel();

  // Keep the unit label correct in the custom input
  const changeLabel = function() {
    const unit = getRadio(unit_radios);
    unit_label.innerText = unit;
  };

  // Listener that fetches and shows combination when select is changed.
  the_select.addEventListener('change', function(evt) {
    const id = evt.currentTarget.options.selectedIndex,
      option = evt.currentTarget.options[id];

    findClosest(null);

    if (id == 0) {
      active_option = null;
      save_button.disabled = true;
    } else {
      showOption(option);
    }
  });

  // Function for custom input.
  const findClosest = function(target) {
    if (target) {
      const unit = getRadio(unit_radios);
      const valid_options = Array.from(the_select.options).filter(option => option.dataset.id !== '-1' && !option.disabled);

      if (valid_options.length === 0) {
        input_div.innerText = 'Ingen tillgänglig kombination för valt läge.';
        closest_div.innerText = '';
        recipe_div.innerHTML = '<span class="dimmed">Inga hantlar lediga</span>';
        total_div.replaceChildren();
        active_option = null;
        save_button.disabled = true;
        return;
      }

      const closestOption = valid_options.reduce((previous, current) =>
        Math.abs(Number(current.dataset[unit]) - target) < Math.abs(Number(previous.dataset[unit]) - target) ? current : previous
      );
      const closest = Number(closestOption.dataset[unit]);
      let converted = 0;

      if (unit == 'lbs') {
        converted = (target * 0.45359237).toFixed(2).replace('.', ',') + ' kg';
      } else if (unit == 'kg') {
        converted = (target * 2.20462262).toFixed(2).replace('.', ',') + ' lbs';
      }

      input_div.innerText = target.toString().replace('.', ',') + ' ' + unit + ' ≈ ' + converted;
      closest_div.innerText = 'Närmaste hantelvikt är: ' + closest.toString().replace('.', ',') + ' ' + unit;

      showOption(closestOption);
    } else {
      // Clear all previous results if input is invalid
      input_div.innerHTML = '&nbsp;';
      closest_div.innerHTML = '&nbsp;';
      document.querySelector('#weight_combo_all').innerHTML = '&nbsp;';
      document.querySelector('#total').innerHTML = '&nbsp;';
      active_option = null;
      save_button.disabled = true;
    }
  };

  // Trigger for custom input
  custom_input.oninput = handleInput;
  function handleInput(evt) {
    if (!isNaN(parseFloat(evt.currentTarget.value))) {
      let target = evt.currentTarget.value;

      // Workaround for bug in findClosest.
      if (target > 100) {
        target = 100;
      }

      findClosest(target);
      the_select.value = '0';
    } else {
      findClosest(null);
    }
  }

  // Handle clicks in reference chart
  const references = document.querySelectorAll('.reference');
  for (let reference of references) {
    reference.addEventListener('click', function(evt) {
      const reference_weight = parseFloat(evt.currentTarget.dataset.lbs),
        input_event = new Event('input');

      unit_radio_lbs.checked = true;
      changeLabel();
      custom_input.value = reference_weight;
      custom_input.dispatchEvent(input_event);
    });
  }

  // Save current combo and disable conflictiong options.
  document.querySelector('#save_combo').addEventListener('click', function(evt) {
    const current_combo = document.querySelector('#weight_combo_all .weight_combo.border');

    if (current_combo) {
      reset_button.style.display = 'block';
      document.querySelector('#saved_combos').appendChild(current_combo);
      custom_input.value = '';
      handleInput(evt);
      save_button.disabled = true;
      active_option = null;
      renderSelects();
    }
  });

  // Remove saved combos, hide button, re-render select
  reset_button.addEventListener('click', function() {
    const saved_combos = document.querySelectorAll('#saved_combos .weight_combo');

    saved_combos.forEach(saved_combo => {
      saved_combo.remove();
    });

    reset_button.style.display = 'none';
    renderSelects();
  });

  renderSelects();
  changeLabel();
  custom_input.focus();
})();
